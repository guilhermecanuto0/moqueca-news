import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { SCOPES, TOPICS, KINDS } from "./classify";
import type { FeedItem } from "./ingest";

const RewriteSchema = z.object({
  skip: z
    .boolean()
    .describe("true se NÃO for notícia de interesse público (publieditorial, venda de produto, horóscopo, promoção, conteúdo patrocinado)"),
  title: z.string().describe("Título novo, original, até 110 caracteres"),
  subtitle: z.string().describe("Linha fina: uma frase que complementa o título, até 200 caracteres"),
  body_paragraphs: z.array(z.string()).describe("3 a 6 parágrafos com texto próprio"),
  scope: z
    .enum(SCOPES)
    .describe("Onde o fato acontece: grande-vitoria, interior (outras cidades do ES), estado (o ES como um todo, sem cidade específica) ou nacional (fora do ES ou o país inteiro)"),
  topic: z.enum(TOPICS).describe("Assunto principal: politica, economia, esportes, cultura ou geral (cidades, polícia, saúde, educação, trânsito, clima, serviços)"),
  kind: z
    .enum(KINDS)
    .describe("noticia (fato de interesse público), servico (concurso, prazo, vacinação, utilidade), comportamento (dieta, beleza, moda, dicas, curiosidades) ou celebridade (fofoca, vida de famosos)"),
  city: z.string().nullable().describe("Cidade principal da notícia, só o nome (ex.: 'Vila Velha'), ou null"),
  uf: z.string().nullable().describe("Sigla do estado da cidade (ES, SP, RJ...), ou null"),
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
- Classificação (a editoria é calculada a partir dela):
  - scope: "grande-vitoria" (Vitória, Vila Velha, Serra, Cariacica, Viana, Guarapari, Fundão), "interior" (demais cidades do ES), "estado" (só quando o fato envolve o ES inteiro e não tem cidade principal, ex.: governo estadual, PM, operação em vários municípios) ou "nacional" (o fato acontece fora do ES ou vale para o país todo, mesmo que o ES seja citado de passagem).
  - O moqueca.news é capixaba, mas isso NÃO torna toda notícia "estado": um evento em Vitória é "grande-vitoria"; uma pesquisa nacional é "nacional".
  - topic: o assunto; use "geral" para cidades, polícia, saúde, educação, trânsito e clima.
  - kind: seja honesto; dica de dieta, beleza, moda e famosos são "comportamento" ou "celebridade", nunca "noticia".
- Títulos e linha fina com maiúscula só na primeira palavra e em nomes próprios (padrão da imprensa brasileira), nunca "Title Case".
- relevance: 9-10 para fatos de grande impacto no ES; 5-8 para notícias locais relevantes; 0-4 para assuntos de pouco interesse. Notícias nacionais sem ligação direta com o ES ficam no máximo em 6, salvo fatos de enorme repercussão no país.
- Fofoca de celebridades, vida pessoal de famosos, moda, "looks", tendências de consumo, brinquedos/colecionáveis, horóscopo e curiosidades sem interesse público: nota no máximo 3 (a menos que envolvam diretamente o ES e tenham relevância real para o capixaba).`;

type GerarParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];
type IA = { models: { generateContent(p: GerarParams): ReturnType<GoogleGenAI["models"]["generateContent"]> } };

/**
 * No plano grátis a cota diária é por chave (por conta Google): se a chave estourar a cota (429),
 * a mesma chamada vai pela GEMINI_API_KEY_RESERVA, de outra conta. Mesma lógica em reels/scripts/ia.mjs.
 */
function novaIA(apiKey: string | undefined): IA {
  const chaves = [...new Set([apiKey, process.env.GEMINI_API_KEY_RESERVA].map((k) => k?.trim()).filter(Boolean) as string[])];
  const clientes = chaves.map((k) => new GoogleGenAI({ apiKey: k, apiVersion: "v1beta" }));
  return {
    models: {
      async generateContent(p: GerarParams) {
        let erro: unknown;
        for (const c of clientes) {
          try {
            return await c.models.generateContent(p);
          } catch (e) {
            erro = e;
            if (!/429|RESOURCE_EXHAUSTED|quota|401|403|API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(String((e as Error)?.message ?? e))) throw e;
          }
        }
        throw erro;
      },
    },
  };
}

let client: IA | null = null;

export function aiEnabled() {
  return !!process.env.GEMINI_API_KEY;
}

/**
 * No plano grátis cada modelo tem a própria cota diária (e alguns ficam sobrecarregados): se um falhar, vale o próximo.
 * GEMINI_MODELS define os primeiros; a reserva entra sempre no fim. Mesma lista em reels/scripts/modelos.mjs.
 */
const MODELOS = [
  ...new Set([
    ...(process.env.GEMINI_MODELS ?? "").split(",").map((m) => m.trim()).filter(Boolean),
    "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash",
    "gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.8-flash",
    // 2.5 por último: o Google desativou para contas novas (404 na chave principal desde 10/12)
    "gemini-2.5-flash-lite", "gemini-2.5-flash",
  ]),
];

/**
 * Fontes do Vargem Alta Agora usam a chave grátis própria (GEMINI_API_KEY_VARGEM), para não gastar a cota do moqueca
 * e do Correio. Sem ela, usam a chave principal.
 */
let clientVargem: IA | null = null;
function clienteDaFonte(item: FeedItem): IA {
  const vargem = process.env.GEMINI_API_KEY_VARGEM;
  if (vargem && (item.source.local === "vargem" || item.source.formato === "prefeitura-vargem-alta"))
    return (clientVargem ??= novaIA(vargem));
  return (client ??= novaIA(process.env.GEMINI_API_KEY));
}

export async function rewriteWithAI(item: FeedItem, sourceText: string): Promise<Rewrite | null> {
  if (!aiEnabled()) return null;
  const client = clienteDaFonte(item);

  const prompt = buildPrompt(item, sourceText);
  // Tenta o modelo configurado e, se estiver sobrecarregado, os alternativos
  // ordem de tentativa: o primeiro é o principal, os demais são reserva
  const models = MODELOS;
  let lastError: unknown;
  for (const model of models) {
    try {
      const r = await callModel(model, prompt);
      if (r) return r; // resposta fora do formato: tenta o próximo
    } catch (e) {
      lastError = e;
    }
  }
  if (lastError) throw lastError;
  return null;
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

// ---------------------------------------------------------------- legenda do Instagram

const CAPTION_SYSTEM = `Você escreve legendas de Instagram para o moqueca.news, portal de notícias do Espírito Santo.
Formato obrigatório:
- 1ª linha: um emoji relacionado + o título curto da notícia (pode resumir).
- Linha em branco, depois 2 a 3 frases curtas resumindo o essencial, só com fatos do texto.
- Linha em branco, depois: "📲 Leia completo: link na bio"
- Linha em branco, depois 4 a 6 hashtags, sempre incluindo #moquecanews e #ES (sem acentos nas hashtags).
Tom: direto, informativo, sem sensacionalismo, sem "você não vai acreditar". Até 600 caracteres.`;

function slugTag(t: string) {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]/g, "");
}

/** Legenda padrão, usada quando a IA não está disponível */
export function fallbackCaption(a: { title: string; subtitle: string; tags: string[]; city: string | null }) {
  const tags = ["moquecanews", "ES", "EspiritoSanto", a.city ? slugTag(a.city) : "", ...a.tags.map(slugTag)]
    .filter(Boolean)
    .filter((t, i, arr) => arr.indexOf(t) === i)
    .slice(0, 6);
  return `🌊 ${a.title}\n\n${a.subtitle}\n\n📲 Leia completo: link na bio\n\n${tags.map((t) => `#${t}`).join(" ")}`;
}

export async function instagramCaption(a: {
  title: string;
  subtitle: string;
  body: string;
  tags: string[];
  city: string | null;
}): Promise<string> {
  if (!aiEnabled()) return fallbackCaption(a);
  client ??= novaIA(process.env.GEMINI_API_KEY);
  const models = MODELOS;
  for (const model of models) {
    try {
      const r = await client.models.generateContent({
        model,
        contents: `Título: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\n\nTexto:\n${a.body.slice(0, 3000)}`,
        config: { systemInstruction: CAPTION_SYSTEM },
      });
      const text = r.text?.trim();
      if (text && text.length > 40) return text.slice(0, 2100);
    } catch {
      /* tenta o próximo modelo */
    }
  }
  return fallbackCaption(a);
}
