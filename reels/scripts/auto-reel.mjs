// Escolhe sozinho a notícia com mais cara de "viralizar" no Instagram capixaba e posta o reel.
// Rodado pelo GitHub Actions em horários fixos (7 por dia). Uso: node scripts/auto-reel.mjs [--marca correio] [--simular]
import "./env.mjs";
import { spawnSync } from "child_process";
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

/** 19h de hoje em Brasília: noite, fora do trabalho, e antes da novela e do jantar */
const HORA_CURIOSIDADE = new Date(
  `${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())}T19:00:00-03:00`,
);

/** Uma curiosidade por dia: agenda para as 19h ou, se já passou, publica na hora */
async function curiosidadeDoDia() {
  const { proximaPauta, narradoPauta, marcarPautaPostada, conferirPautas } = await import("./narrado.mjs");
  const { publicar, situacaoPost } = await import("./post-reel.mjs");
  const { feitaHoje } = await conferirPautas(situacaoPost, { gravar: !simulate });
  if (feitaHoje) {
    console.log("A curiosidade de hoje já foi ao ar ou está agendada.");
    return "ja-tem";
  }
  const pauta = await proximaPauta();
  if (!pauta) {
    console.log("::warning::Fila de curiosidades vazia: segue com uma notícia narrada.");
    return "vazia";
  }
  console.log(`Pauta da vez: ${pauta.titulo}`);
  if (simulate) return "postada";
  const feito = await narradoPauta(pauta);
  // o agendamento precisa de folga; em cima da hora, publica direto
  const quando = HORA_CURIOSIDADE.getTime() - Date.now() > 5 * 60e3 ? HORA_CURIOSIDADE : null;
  const postId = await publicar({ marca, video: comprimir(feito.out), legenda: feito.legenda, quando });
  await marcarPautaPostada(pauta.id, postId, quando ?? new Date());
  return "postada";
}

/** Arquivo menor (uns 3x): envio mais seguro, e o Instagram recomprime de qualquer jeito */
function comprimir(video) {
  const leve = video.replace(/\.mp4$/, "-leve.mp4");
  const r = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-i", video, "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "5M", "-bufsize", "10M",
    "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", leve,
  ]);
  return r.status === 0 ? leve : video;
}

async function main() {
  // curiosidade do dia: no horário dela, ou no lugar da notícia da noite se a das 19h não foi ao ar
  if (marca.id === "correio" && (FORMATO === "pauta" || Date.now() > HORA_CURIOSIDADE.getTime() + 10 * 60e3)) {
    const r = await curiosidadeDoDia();
    if (r === "postada" || (r === "ja-tem" && FORMATO === "pauta")) return;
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
