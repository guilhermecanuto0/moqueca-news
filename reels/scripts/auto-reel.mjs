// Escolhe sozinho a notícia com mais cara de "viralizar" no Instagram capixaba e posta o reel.
// Rodado pelo GitHub Actions em horários fixos. Uso: node scripts/auto-reel.mjs [--marca correio] [--formato narrado] [--vaga 08:00] [--simular]
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { postReel } from "./post-reel.mjs";
import { setReelStatus } from "./reel-status.mjs";
import { marcaDosArgs } from "./marcas.mjs";
import { VAGAS_CURIOSIDADE, VAGAS_NOTICIA, horaDaVaga, quandoCuriosidade, quandoNoticia } from "./agenda.mjs";
import { MODELOS } from "./modelos.mjs";

const simulate = process.argv.includes("--simular");
const marca = marcaDosArgs();
// cartao (padrão) | narrado (notícia com voz) | pauta (só confere as curiosidades do dia)
const FORMATO = process.argv.includes("--formato") ? process.argv[process.argv.indexOf("--formato") + 1] : "cartao";
// hora de Brasília em que a notícia vai ao ar (grade do Correio, em agenda.mjs); sem ela, publica na hora
const VAGA = process.argv.includes("--vaga") ? process.argv[process.argv.indexOf("--vaga") + 1] || null : null;
if (VAGA && !VAGAS_NOTICIA[VAGA]) throw new Error(`Vaga desconhecida: ${VAGA}`);
const c = marca.colunas;
const MIN_GAP_MIN = 50; // evita dois reels colados se o agendador disparar duas vezes

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const since = (h) => new Date(Date.now() - h * 3600e3).toISOString();

const br = (d) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

/** Últimos reels postados: para não repetir assunto e respeitar o intervalo */
async function recentReels() {
  const { data, error } = await sb
    .from("articles")
    .select(`title,category,${c.atualizado}`)
    .eq(c.status, "postado")
    .gte(c.atualizado, since(48))
    .order(c.atualizado, { ascending: false });
  if (error) throw error;
  return data.map((r) => ({ ...r, quando: r[c.atualizado] }));
}

// só as que ainda não tiveram reel desta marca (nem tentativa com erro), já em ordem de nota
const candidates = () => marca.candidatos(sb, since(marca.janelaHoras));

// o mesmo fato chega de vários sites com títulos diferentes
const raizes = (t) =>
  new Set(
    String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]{4,}/g)
      ?.filter((w) => !/^(cachoeiro|itapemirim|espirito|santo|para|apos|sobre|neste|nesta|pela|pelo|com)$/.test(w))
      .map((w) => w.slice(0, 5)) ?? [],
  );
function mesmoFato(a, b) {
  const [x, y] = [raizes(a), raizes(b)];
  const comuns = [...x].filter((w) => y.has(w)).length;
  return comuns >= 3 && comuns / Math.min(x.size, y.size) >= 0.5;
}

async function rank(list, posted) {
  if (!process.env.GEMINI_API_KEY) return list;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  const models = MODELOS;
  const contents = [
    `Vai ao ar: ${br(VAGA ? (quandoNoticia(VAGA) ?? new Date()) : new Date())}`,
    "",
    "Reels já postados nas últimas 48h:",
    ...(posted.length ? posted.map((p) => `- [${p.category}] ${p.title}`) : ["(nenhum)"]),
    "",
    "Notícias disponíveis:",
    ...list.map((a) => `${a.id} | ${a.category}${a.city ? ` (${a.city})` : ""} | nota ${a.relevance ?? "-"} | publicada ${br(a.created_at ?? a.published_at)} | ${a.title} — ${a.subtitle}`),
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

/**
 * Duas curiosidades por dia, nos melhores horários. Toda execução confere as duas vagas e agenda a que faltar:
 * se uma execução falhar, a seguinte resolve.
 */
async function curiosidadesDoDia() {
  const { proximaPauta, narradoPauta, marcarPautaPostada, conferirPautas, baixarPronto, legendaPauta, comprimir } = await import("./narrado.mjs");
  const { publicar, situacaoPost } = await import("./post-reel.mjs");
  const { vagasFeitas } = await conferirPautas(situacaoPost, { gravar: !simulate });
  const usadas = [];
  for (const vaga of VAGAS_CURIOSIDADE) {
    if (vagasFeitas.includes(vaga)) {
      console.log(`Curiosidade das ${vaga}: já agendada ou no ar.`);
      continue;
    }
    if (quandoCuriosidade(vaga) === undefined) {
      console.log(`Curiosidade das ${vaga}: horário perdido hoje.`);
      continue;
    }
    const pauta = await proximaPauta(usadas);
    if (!pauta) {
      console.log("::warning::Fila de curiosidades vazia.");
      return;
    }
    usadas.push(pauta.id);
    let video = await baixarPronto(pauta);
    // gerar aqui leva uns 10 min: só quando a hora está chegando
    if (!video && horaDaVaga(vaga) - Date.now() > 5 * 3600e3) {
      console.log(`Curiosidade das ${vaga} (${pauta.id}): sem vídeo adiantado; fica para uma execução mais perto da hora.`);
      continue;
    }
    console.log(`Curiosidade das ${vaga}: ${pauta.titulo}${video ? " (vídeo adiantado)" : ""}`);
    if (simulate) continue;
    video ??= comprimir((await narradoPauta(pauta)).out);
    const quando = quandoCuriosidade(vaga) ?? null;
    const postId = await publicar({ marca, video, legenda: legendaPauta(pauta), quando });
    await marcarPautaPostada(pauta.id, postId, quando ?? new Date(), vaga);
  }
}

async function main() {
  if (marca.id === "correio") {
    try {
      await curiosidadesDoDia();
    } catch (e) {
      // a notícia sai mesmo assim; a próxima execução tenta a curiosidade de novo
      console.error(`::error::Curiosidade: ${e.message}`);
      process.exitCode = 1;
    }
    if (FORMATO === "pauta") return;
  }
  const posted = await recentReels();
  const last = posted[0]?.quando;
  // com vaga marcada, o horário de ir ao ar já garante a distância entre os reels
  if (!VAGA && !simulate && last && Date.now() - new Date(last).getTime() < MIN_GAP_MIN * 60e3) {
    console.log(`Último reel há menos de ${MIN_GAP_MIN} min. Nada a fazer.`);
    return;
  }
  const list = (await candidates()).filter((a) => !posted.some((p) => mesmoFato(a.title, p.title)));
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
      await postReel(a.id, { status: true, marca, formato: FORMATO === "cartao" ? "cartao" : "narrado", quando: VAGA ? quandoNoticia(VAGA) : null });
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
