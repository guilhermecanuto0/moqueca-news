import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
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

const SYSTEM = `Você é editor do moqueca.news, portal de notícias focado no Espírito Santo (ES) com as notícias mais importantes do Brasil.

Sua tarefa: a partir do texto de uma matéria de outro veículo, escrever uma NOTA ORIGINAL do moqueca.news.

Regras:
- Escreva com suas próprias palavras, em português do Brasil, estilo jornalístico claro e direto (pirâmide invertida). Nunca copie frases do original; não use aspas longas.
- Use APENAS fatos presentes no texto-fonte. Não invente números, nomes, declarações ou detalhes. Se algo não estiver claro, omita.
- Texto mais curto que o original: 3 a 6 parágrafos curtos.
- Não mencione o veículo de origem no corpo do texto (o site cita a fonte automaticamente abaixo da matéria).
- Em casos de crimes, preserve a presunção de inocência ("suspeito", "investigado") e não exponha vítimas menores de idade.
- Editorias: "grande-vitoria" (Vitória, Vila Velha, Serra, Cariacica, Viana, Guarapari, Fundão), "interior" (demais cidades do ES), "espirito-santo" (assuntos do Estado como um todo), "politica", "economia", "brasil" (nacional geral), "esportes", "cultura".
- relevance: 9-10 para fatos de grande impacto no ES; 5-8 para notícias locais relevantes; 0-4 para assuntos de pouco interesse.`;

let client: Anthropic | null = null;

export function aiEnabled() {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function rewriteWithAI(item: FeedItem, sourceText: string): Promise<Rewrite | null> {
  if (!aiEnabled()) return null;
  client ??= new Anthropic();

  const response = await client.messages.parse({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: "low", format: zodOutputFormat(RewriteSchema) },
    messages: [
      {
        role: "user",
        content: `Fonte: ${item.source.name}
Título original: ${item.title}
Publicado em: ${item.publishedAt?.toISOString() ?? "desconhecido"}
Categorias na fonte: ${item.feedCategories.join(", ") || "—"}

Texto-fonte:
"""
${sourceText}
"""`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  const out = response.parsed_output;
  return {
    ...out,
    relevance: Math.max(0, Math.min(10, Math.round(out.relevance))),
    tags: out.tags.slice(0, 5),
  };
}
