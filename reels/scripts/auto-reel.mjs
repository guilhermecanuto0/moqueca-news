// Escolhe sozinho a notícia com mais cara de "viralizar" no Instagram capixaba e posta o reel.
// Rodado pelo GitHub Actions em horários fixos (7 por dia). Uso: node scripts/auto-reel.mjs [--marca correio] [--simular]
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { postReel } from "./post-reel.mjs";
import { setReelStatus } from "./reel-status.mjs";
import { marcaDosArgs } from "./marcas.mjs";

const simulate = process.argv.includes("--simular");
const marca = marcaDosArgs();
// cartao (padrão) | narrado (notícia com voz) | pauta (curiosidade da fila; sem pauta, vira narrado)
const FORMATO = process.argv.includes("--formato") ? process.argv[process.argv.indexOf("--formato") + 1] : "cartao";
const c = marca.colunas;
const MIN_GAP_MIN = 50; // evita dois reels colados se o agendador disparar duas vezes

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const since = (h) => new Date(Date.now() - h * 3600e3).toISOString();

/** Últimos reels postados: para não repetir assunto e respeitar o intervalo */
async function recentReels() {
  const { data, error } = await sb
    .from("articles")
    .select(`title,category,${c.atualizado}`)
    .eq(c.status, "postado")
    .gte(c.atualizado, since(24))
    .order(c.atualizado, { ascending: false });
  if (error) throw error;
  return data.map((r) => ({ ...r, quando: r[c.atualizado] }));
}

// só as que ainda não tiveram reel desta marca (nem tentativa com erro), já em ordem de nota
const candidates = () => marca.candidatos(sb, since(marca.janelaHoras));

async function rank(list, posted) {
  if (!process.env.GEMINI_API_KEY) return list;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  const models = (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash").split(",").map((m) => m.trim());
  const contents = [
    "Reels já postados nas últimas 24h:",
    ...(posted.length ? posted.map((p) => `- [${p.category}] ${p.title}`) : ["(nenhum)"]),
    "",
    "Notícias disponíveis:",
    ...list.map((a) => `${a.id} | ${a.category}${a.city ? ` (${a.city})` : ""} | nota ${a.relevance ?? "-"} | ${a.title} — ${a.subtitle}`),
  ].join("\n");
  for (const model of models) {
    try {
      const r = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: marca.rankSystem,
          responseMimeType: "application/json",
          responseSchema: { type: "object", properties: { ids: { type: "array", items: { type: "string" } } }, required: ["ids"] },
        },
      });
      const ids = JSON.parse(r.text).ids ?? [];
      const byId = new Map(list.map((a) => [a.id, a]));
      const ranked = ids.map((id) => byId.get(id)).filter(Boolean);
      if (ranked.length) return [...new Set([...ranked, ...list])];
    } catch (e) {
      console.warn(`(${model}: ${String(e.message ?? e).slice(0, 100)})`);
    }
  }
  return list; // sem IA: nota e horário (já vem na ordem abaixo)
}

async function main() {
  if (FORMATO === "pauta") {
    const { proximaPauta, narradoPauta, marcarPautaPostada } = await import("./narrado.mjs");
    const { publicar } = await import("./post-reel.mjs");
    const pauta = await proximaPauta();
    if (pauta) {
      console.log(`Pauta da vez: ${pauta.titulo}`);
      if (simulate) return;
      const feito = await narradoPauta(pauta);
      const postId = await publicar({ marca, video: feito.out, legenda: feito.legenda });
      await marcarPautaPostada(pauta.id, postId);
      return;
    }
    console.log("Fila de pautas vazia: segue com uma notícia narrada.");
  }
  const posted = await recentReels();
  const last = posted[0]?.quando;
  if (!simulate && last && Date.now() - new Date(last).getTime() < MIN_GAP_MIN * 60e3) {
    console.log(`Último reel há menos de ${MIN_GAP_MIN} min. Nada a fazer.`);
    return;
  }
  const list = await candidates();
  if (!list.length) {
    console.log("Nenhuma notícia nova com foto para virar reel.");
    return;
  }
  const ranked = await rank(list, posted);
  console.log("Ordem escolhida:");
  ranked.slice(0, 5).forEach((a, i) => console.log(`  ${i + 1}. [${a.category}] nota ${a.relevance} · ${a.title}`));
  if (simulate) return;

  // tenta a melhor; se a geração falhar, a segunda
  for (const a of ranked.slice(0, 2)) {
    try {
      console.log(`\n▶ Reel: ${a.title}`);
      await postReel(a.id, { status: true, marca, formato: FORMATO === "cartao" ? "cartao" : "narrado" });
      return;
    } catch (e) {
      console.error(`✖ ${e.message}`);
      await setReelStatus(a.id, "erro", {}, marca).catch(() => {});
    }
  }
  process.exit(1);
}

main().catch((e) => {
  console.error("✖", e.message);
  process.exit(1);
});
