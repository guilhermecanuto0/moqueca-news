// Roteiro do reel: a IA resume a notícia em cenas curtas (sem inventar nada)
import { GoogleGenAI } from "@google/genai";

const SCHEMA = {
  type: "object",
  properties: {
    hook: { type: "string", description: "Frase de capa, até 70 caracteres, que faz a pessoa parar de rolar. Sentence case." },
    stat: {
      type: "object",
      nullable: true,
      description: "O número mais forte da notícia, se houver um no texto. null se não houver número relevante.",
      properties: {
        value: { type: "string", description: "Só o número com unidade curta, até 10 caracteres. Ex.: 'R$ 39,8 bi', '70%', '1.200'" },
        label: { type: "string", description: "O que o número significa, até 70 caracteres" },
      },
      required: ["value", "label"],
    },
    points: {
      type: "array",
      description: "Exatamente 3 cenas com os fatos principais, em ordem lógica",
      items: {
        type: "object",
        properties: {
          kicker: { type: "string", description: "Rótulo curto da cena, até 22 caracteres. Ex.: 'O que aconteceu', 'Por que importa', 'E agora?'" },
          text: { type: "string", description: "Uma frase, até 105 caracteres" },
        },
        required: ["kicker", "text"],
      },
    },
    cta: { type: "string", description: "Pergunta ou chamada final, até 55 caracteres, que leva a ler a matéria completa" },
  },
  required: ["hook", "stat", "points", "cta"],
};

const REGRAS = `Use APENAS fatos do texto. Não invente números, nomes nem declarações.
Frases curtas, diretas, em português do Brasil, maiúscula só no início e em nomes próprios.
O hook é a frase de capa: concreta, com o fato mais forte (não use "Você sabia", nem clickbait enganoso).
As 3 cenas não repetem o hook nem o número: cada uma traz uma informação nova (contexto, consequência, próximo passo).
Respeite os limites de caracteres: o texto aparece grande na tela do celular.
Em crimes, preserve a presunção de inocência ("suspeito", "investigado").`;

const clip = (s, n) => {
  s = String(s ?? "").trim();
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
};

/** Frases inteiras que cabem na tela (sem cortar no meio) */
function sentencesThatFit(text, max) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= max);
}

/** Sem IA: monta o roteiro com título, linha fina e frases inteiras do texto */
export function fallbackScript(a) {
  const kickers = ["O que aconteceu", "Os detalhes", "E agora?"];
  const pool = [...sentencesThatFit(a.subtitle ?? "", 115), ...sentencesThatFit(a.body, 115)];
  const seen = new Set();
  const picked = pool.filter((t) => !seen.has(t) && seen.add(t)).slice(0, 3);
  // se faltar frase curta, corta a mais longa numa vírgula
  for (const t of sentencesThatFit(a.body, 400)) {
    if (picked.length >= 3) break;
    const cut = t.slice(0, 110).replace(/,[^,]*$/, ".");
    if (cut.length >= 30 && !picked.includes(cut)) picked.push(cut);
  }
  return {
    hook: clip(a.title, 80),
    stat: null,
    points: picked.map((t, i) => ({ kicker: kickers[i], text: t })),
    cta: "Leia a matéria completa",
  };
}

function normalize(s, a) {
  const points = (s.points ?? []).filter((p) => p?.text).slice(0, 3);
  if (points.length < 2) return fallbackScript(a);
  return {
    hook: clip(s.hook || a.title, 80),
    stat: s.stat?.value && s.stat?.label && /\d/.test(s.stat.value) ? { value: clip(s.stat.value, 12), label: clip(s.stat.label, 80) } : null,
    points: points.map((p) => ({ kicker: clip(p.kicker, 24), text: clip(p.text, 115) })),
    cta: clip(s.cta || "Leia a matéria completa", 60),
  };
}

export async function makeScript(a, quem = "Você roteiriza reels de notícia do moqueca.news (portal do Espírito Santo).") {
  const SYSTEM = `${quem}\n${REGRAS}`;
  if (!process.env.GEMINI_API_KEY) return fallbackScript(a);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  const models = (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash").split(",").map((m) => m.trim());
  const contents = `Título: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\n\nTexto:\n${a.body.slice(0, 4000)}`;
  // até 3 rodadas: modelos sobrecarregados (503) costumam voltar em segundos
  for (let round = 0; round < 3; round++) {
    let onlyQuota = true;
    for (const model of models) {
      try {
        const r = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction: SYSTEM, responseMimeType: "application/json", responseSchema: SCHEMA },
        });
        return normalize(JSON.parse(r.text), a);
      } catch (e) {
        const msg = String(e.message ?? e);
        if (!msg.includes("429")) onlyQuota = false;
        console.warn(`  (${model} falhou: ${msg.slice(0, 120)})`);
      }
    }
    if (onlyQuota) break; // cota do dia esgotada: não adianta esperar
    await new Promise((r) => setTimeout(r, 20000));
  }
  return fallbackScript(a);
}
