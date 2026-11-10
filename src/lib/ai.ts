import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { CATEGORY_SLUGS } from "./types";
import type { FeedItem } from "./ingest";

const RewriteSchema = z.object({
  skip: z
    .boolean()
    .describe("true se NÃO for notícia de interesse público (publieditorial, venda de produto, horóscopo, promoção, conteúdo patrocinado)"),
  title: z.string().describe("Título novo, original, até 110 caracteres"),
  subtitle: z.string().describe("Linha fina: uma frase que complementa o título, até 200 caracteres"),
  body_paragraphs: z.array(z.string()).describe("3 a 6 parágrafos com texto próprio"),
  category: z.enum(CATEGORY_SLUGS),
  city: z.string().nullable().describe("Cidade principal da notícia, ou null"),
  tags: z.array(z.string()).describe("3 a 5 tags curtas"),
  relevance: z.number().describe("0 a 10: importância para o leitor do Espírito Santo"),
});

export type Rewrite = z.infer<typeof RewriteSchema>;

const RESPONSE_SCHEMA = z.toJSONSchema(RewriteSchema);

const SYSTEM = `Você é editor do moqueca.news, portal de notícias focado no Espírito Santo (ES) com as notícias mais importantes do Brasil.

Sua tarefa: a partir do texto de uma matéria de outro veículo, escrever uma NOTA ORIGINAL do moqueca.news.

Regras:
- Escreva com suas próprias palavras, em português do Brasil, estilo jornalístico claro e direto (pirâmide invertida). Nunca copie frases do original; não use aspas longas.
- Use APENAS fatos presentes no texto-fonte. Não invente números, nomes, declarações ou detalhes. Se algo não estiver claro, omita.
- Texto mais curto que o original: 3 a 6 parágrafos curtos.
- Não mencione o veículo de origem no corpo do texto (o site cita a fonte automaticamente abaixo da matéria).
- Em casos de crimes, preserve a presunção de inocência ("suspeito", "investigado") e não exponha vítimas menores de idade.
- Editorias: "grande-vitoria" (Vitória, Vila Velha, Serra, Cariacica, Viana, Guarapari, Fundão), "interior" (demais cidades do ES), "espirito-santo" (assuntos do Estado como um todo), "politica", "economia", "brasil" (nacional geral), "esportes", "cultura".
- Títulos e linha fina com maiúscula só na primeira palavra e em nomes próprios (padrão da imprensa brasileira), nunca "Title Case".
- relevance: 9-10 para fatos de grande impacto no ES; 5-8 para notícias locais relevantes; 0-4 para assuntos de pouco interesse. Notícias nacionais sem ligação direta com o ES ficam no máximo em 6, salvo fatos de enorme repercussão no país.
- Fofoca de celebridades, vida pessoal de famosos, moda, "looks", tendências de consumo, brinquedos/colecionáveis, horóscopo e curiosidades sem interesse público: nota no máximo 3 (a menos que envolvam diretamente o ES e tenham relevância real para o capixaba).`;

let client: GoogleGenAI | null = null;

export function aiEnabled() {
  return !!process.env.GEMINI_API_KEY;
}

export async function rewriteWithAI(item: FeedItem, sourceText: string): Promise<Rewrite | null> {
  if (!aiEnabled()) return null;
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });

  const prompt = buildPrompt(item, sourceText);
  // Tenta o modelo configurado e, se estiver sobrecarregado, os alternativos
  // ordem de tentativa: o primeiro é o principal, os demais são reserva
  const models = (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  let lastError: unknown;
  for (const model of models) {
    try {
      return await callModel(model, prompt);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

function buildPrompt(item: FeedItem, sourceText: string) {
  return `Fonte: ${item.source.name}
Título original: ${item.title}
Publicado em: ${item.publishedAt?.toISOString() ?? "desconhecido"}
Categorias na fonte: ${item.feedCategories.join(", ") || "—"}

Texto-fonte:
"""
${sourceText}
"""`;
}

async function callModel(model: string, contents: string): Promise<Rewrite | null> {
  const response = await client!.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: SYSTEM,
      responseMimeType: "application/json",
      responseJsonSchema: RESPONSE_SCHEMA,
    },
  });

  const raw = response.text;
  if (!raw) return null;
  const parsed = RewriteSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) return null;
  const out = parsed.data;
  return {
    ...out,
    relevance: Math.max(0, Math.min(10, Math.round(out.relevance))),
    tags: out.tags.slice(0, 5),
  };
}
