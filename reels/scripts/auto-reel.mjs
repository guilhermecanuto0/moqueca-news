// Escolhe sozinho a notícia com mais cara de "viralizar" no Instagram capixaba e posta o reel.
// Rodado pelo GitHub Actions em horários fixos (7 por dia). Uso: node scripts/auto-reel.mjs [--simular]
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { postReel } from "./post-reel.mjs";
import { setReelStatus } from "./reel-status.mjs";

const simulate = process.argv.includes("--simular");
const WINDOW_HOURS = Number(process.env.AUTO_REEL_WINDOW_HOURS) || 14;
const MIN_GAP_MIN = 50; // evita dois reels colados se o agendador disparar duas vezes

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const since = (h) => new Date(Date.now() - h * 3600e3).toISOString();

/** Últimos reels postados: para não repetir assunto e respeitar o intervalo */
async function recentReels() {
  const { data, error } = await sb
    .from("articles")
    .select("title,category,reel_updated_at")
    .eq("reel_status", "postado")
    .gte("reel_updated_at", since(24))
    .order("reel_updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function candidates() {
  const { data, error } = await sb
    .from("articles")
    .select("id,title,subtitle,category,city,relevance,image_url,published_at,reel_status")
    .eq("status", "published")
    .eq("ai_generated", true)
    .not("image_url", "is", null)
    .gte("published_at", since(WINDOW_HOURS))
    .order("published_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  // só as que ainda não tiveram reel (nem tentativa com erro)
  return data.filter((a) => !a.reel_status);
}

const SYSTEM = `Você é o editor de redes sociais do moqueca.news, portal de notícias do Espírito Santo.
Escolha quais notícias viram Reel no Instagram, em ordem de prioridade. O objetivo é alcance entre capixabas:
- Prioridade máxima: assuntos do ES que as pessoas comentam e compartilham — segurança e polícia de grande repercussão,
  trânsito e Terceira Ponte, chuva e clima, preços e bolso, empregos e concursos, obras, praias, curiosidades e orgulho capixaba,
  Desportiva, Rio Branco e esportes com capixabas, cultura e eventos que mexem com a Grande Vitória.
- Também entram grandes notícias nacionais, de enorme repercussão no país.
- Evite: notas burocráticas, agenda institucional, assuntos de nicho, e temas repetidos em relação aos reels já postados hoje.
Responda só com os IDs, do melhor para o pior.`;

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
          systemInstruction: SYSTEM,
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
  const posted = await recentReels();
  const last = posted[0]?.reel_updated_at;
  if (!simulate && last && Date.now() - new Date(last).getTime() < MIN_GAP_MIN * 60e3) {
    console.log(`Último reel há menos de ${MIN_GAP_MIN} min. Nada a fazer.`);
    return;
  }
  const list = (await candidates()).sort(
    (a, b) => (b.relevance ?? 0) - (a.relevance ?? 0) || b.published_at.localeCompare(a.published_at),
  );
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
      await postReel(a.id, { status: true });
      return;
    } catch (e) {
      console.error(`✖ ${e.message}`);
      await setReelStatus(a.id, "erro").catch(() => {});
    }
  }
  process.exit(1);
}

main().catch((e) => {
  console.error("✖", e.message);
  process.exit(1);
});
