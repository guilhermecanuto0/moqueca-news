// Reclassifica notícias já coletadas com as regras novas de editoria
// Uso: node reels/scripts/reclassificar.mjs [--horas 36] [--status pending|todas] [--sem-ia] [--aplicar]
// Sem --aplicar, só mostra o antes e depois. Com --sem-ia (ou se a IA não responder),
// usa só a regra fixa: cidade da notícia e fonte nacional sem menção ao ES.
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { classify, SCOPES, TOPICS, KINDS } from "../../src/lib/classify.ts";

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const hours = Number(opt("--horas", 36));
const status = opt("--status", "pending");
const apply = args.includes("--aplicar");
const noAI = args.includes("--sem-ia") || !process.env.GEMINI_API_KEY;

/** Sem IA: parte do que já está gravado */
const GEO = ["espirito-santo", "grande-vitoria", "interior", "brasil"];
const fromStored = (a) => ({
  scope: a.category === "brasil" ? "nacional" : a.category === "grande-vitoria" || a.category === "interior" ? a.category : "estado",
  topic: GEO.includes(a.category) ? "geral" : a.category,
  kind: "noticia",
  city: a.city,
  uf: null,
  relevance: a.relevance ?? 6,
});

const SOURCES_BR = new Set(["Agência Brasil"]);

const SCHEMA = {
  type: "object",
  properties: {
    scope: { type: "string", enum: [...SCOPES] },
    topic: { type: "string", enum: [...TOPICS] },
    kind: { type: "string", enum: [...KINDS] },
    city: { type: "string", nullable: true },
    uf: { type: "string", nullable: true },
    relevance: { type: "number" },
  },
  required: ["scope", "topic", "kind", "city", "uf", "relevance"],
};

const SYSTEM = `Você classifica notícias do moqueca.news, portal do Espírito Santo (ES).
- scope: "grande-vitoria" (Vitória, Vila Velha, Serra, Cariacica, Viana, Guarapari, Fundão), "interior" (demais cidades do ES), "estado" (só quando envolve o ES inteiro e não tem cidade principal, ex.: governo estadual, PM, operação em vários municípios) ou "nacional" (acontece fora do ES ou vale para o país todo, mesmo que o ES seja citado de passagem).
- O portal é capixaba, mas isso NÃO torna toda notícia "estado": evento em Vitória é "grande-vitoria"; pesquisa nacional é "nacional".
- topic: politica, economia, esportes, cultura ou geral (cidades, polícia, saúde, educação, trânsito, clima).
- kind: noticia, servico (concurso, prazo, utilidade), comportamento (dieta, beleza, moda, dicas, curiosidades) ou celebridade (fofoca, famosos).
- city: cidade principal, só o nome, ou null. uf: sigla do estado da cidade, ou null.
- relevance 0-10 para o leitor capixaba: 9-10 grande impacto no ES; 5-8 local relevante; nacional sem ligação com o ES no máximo 6; comportamento e celebridade no máximo 3.`;

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
const models = (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash").split(",").map((m) => m.trim());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(a, tries = 3) {
  const contents = `Fonte: ${a.source_name}\nTítulo: ${a.title}\nLinha fina: ${a.subtitle}\n\nTexto:\n${a.body.slice(0, 2500)}`;
  for (const model of models) {
    try {
      const r = await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction: SYSTEM, responseMimeType: "application/json", responseSchema: SCHEMA },
      });
      return JSON.parse(r.text);
    } catch (e) {
      if (!String(e.message ?? e).includes("429")) console.warn(`  (${model}: ${String(e.message ?? e).slice(0, 90)})`);
    }
  }
  // limite por minuto do plano grátis: espera e tenta de novo
  if (tries > 1) {
    await sleep(30000);
    return ask(a, tries - 1);
  }
  return null;
}

let q = sb
  .from("articles")
  .select("id,title,subtitle,body,source_name,category,city,relevance,status")
  .gte("created_at", new Date(Date.now() - hours * 3600e3).toISOString())
  .eq("ai_generated", true)
  .order("created_at");
if (status !== "todas") q = q.eq("status", status);
const { data, error } = await q;
if (error) throw error;
console.log(`${data.length} notícias (${status}, últimas ${hours}h)${apply ? "" : " · simulação"}\n`);

let changed = 0;
for (const a of data) {
  let c = noAI ? null : (await sleep(4500), await ask(a));
  if (!c) {
    if (!noAI) console.log(`  (sem resposta da IA, usando só a regra fixa)`);
    c = fromStored(a);
  }
  const out = classify({
    ...c,
    sourceRegion: SOURCES_BR.has(a.source_name) ? "brasil" : "es",
    text: `${a.title}\n${a.subtitle}\n${a.body}`,
  });
  const newStatus = a.status === "pending" && out.relevance < 6 ? "rejected" : a.status;
  const diff = out.category !== a.category || newStatus !== a.status;
  if (diff) changed++;
  console.log(
    `${diff ? "→" : " "} ${a.category.padEnd(14)} ${diff ? out.category.padEnd(14) : "".padEnd(14)} nota ${a.relevance}→${out.relevance}${newStatus !== a.status ? " REJEITA" : ""} | ${c.scope}/${c.topic}/${c.kind}${c.city ? ` (${c.city})` : ""} | ${a.title.slice(0, 70)}`,
  );
  if (apply && diff) {
    const { error: e } = await sb
      .from("articles")
      .update({ category: out.category, relevance: out.relevance, status: newStatus, city: c.city ?? a.city })
      .eq("id", a.id);
    if (e) console.warn("  ✖", e.message);
  }
}
console.log(`\n${changed} mudança(s)${apply ? " aplicada(s)" : ". Rode com --aplicar para gravar."}`);
