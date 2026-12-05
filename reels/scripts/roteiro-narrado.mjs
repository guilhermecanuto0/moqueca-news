// Roteiro do reel NARRADO de notícia: a IA escreve a narração em blocos curtos, só com fatos do texto.
// Trava: todo número que aparece num quadro de dados precisa existir no texto original.
import { GoogleGenAI } from "@google/genai";
import { MODELOS } from "./modelos.mjs";

const SCHEMA = {
  type: "object",
  properties: {
    titulo: { type: "string", description: "Manchete da capa, até 55 caracteres, sentence case, sem ponto final" },
    blocos: {
      type: "array",
      description: "4 a 6 blocos de narração, na ordem. Total de 90 a 140 palavras.",
      items: {
        type: "object",
        properties: {
          fala: { type: "string", description: "O que o locutor fala neste bloco: 1 ou 2 frases curtas, até 28 palavras. Números por extenso só se forem pequenos." },
          dado: {
            type: "object",
            nullable: true,
            description: "Quadro opcional na tela com o dado mais forte deste bloco. null se não houver número ou lista clara no texto.",
            properties: {
              tipo: { type: "string", enum: ["numero", "lista", "comparacao"] },
              valor: { type: "string", description: "tipo numero: só o número com unidade curta, até 10 caracteres (ex.: 'R$ 2,4 mi', '48 h', '300')" },
              rotulo: { type: "string", description: "tipo numero: o que o número significa, até 40 caracteres" },
              itens: { type: "array", items: { type: "string" }, description: "tipo lista: 2 a 4 itens de até 24 caracteres" },
              a: { type: "object", properties: { valor: { type: "string" }, rotulo: { type: "string" } } },
              b: { type: "object", properties: { valor: { type: "string" }, rotulo: { type: "string" } } },
            },
            required: ["tipo"],
          },
        },
        required: ["fala"],
      },
    },
    pergunta: { type: "string", description: "Pergunta curta sobre o assunto, até 60 caracteres (vai na tela no fim)" },
  },
  required: ["titulo", "blocos", "pergunta"],
};

const SYSTEM = `Você é o locutor do Correio do Itabira, perfil de notícias de Cachoeiro de Itapemirim e do Sul do Espírito Santo no Instagram.
Escreva a narração de um reel de 40 a 55 segundos sobre a notícia abaixo, em blocos curtos.
Regras:
- Use APENAS fatos do texto. Não invente números, nomes, datas nem declarações.
- O 1º bloco é o gancho: o fato mais forte, dito de forma que a pessoa pare de rolar. Sem "Você sabia".
- Os blocos seguintes trazem contexto, consequência e o que acontece agora. Não repita informação.
- Frases faladas, curtas, em português do Brasil, tom de rádio de cidade: direto, sóbrio, próximo.
- Cite a fonte uma vez ("segundo a Prefeitura", "segundo A Gazeta").
- Em crimes, preserve a presunção de inocência ("suspeito", "investigado").
- O último bloco pede para mandar o vídeo a quem precisa saber, ligado ao assunto, numa frase curta (ex.: "Manda esse vídeo pra quem passa pela BR-101 todo dia.", "Manda pra quem mora em Alegre."). Pode vir depois de uma pergunta curta.
- Quadro de dados ("dado"): preencha em 2 ou 3 blocos sempre que o texto tiver números (valores em R$, porcentagens, datas, prazos, quantidades) ou uma lista curta. Copie o número exatamente como está no texto. Nunca invente.`;

const digitos = (s) => (String(s).match(/\d+/g) ?? []).join(" ");
const normal = (s) => String(s).replace(/\s+/g, " ").toLowerCase();

/** Remove quadros com números que não estão no texto de origem */
function checar(dado, texto) {
  if (!dado?.tipo) return null;
  const fonte = normal(texto).replace(/\./g, "");
  const ok = (v) => (digitos(v) ? digitos(v).split(" ").every((n) => fonte.includes(n.replace(/^0+/, "") || "0")) : true);
  if (dado.tipo === "numero" && dado.valor && dado.rotulo && /\d/.test(dado.valor) && ok(dado.valor)) return { tipo: "numero", valor: dado.valor.slice(0, 12), rotulo: dado.rotulo.slice(0, 44) };
  if (dado.tipo === "lista" && dado.itens?.length >= 2 && dado.itens.every(ok)) return { tipo: "lista", itens: dado.itens.slice(0, 4).map((x) => x.slice(0, 26)) };
  if (dado.tipo === "comparacao" && dado.a?.valor && dado.b?.valor && ok(dado.a.valor) && ok(dado.b.valor))
    return { tipo: "comparacao", a: { valor: dado.a.valor.slice(0, 10), rotulo: (dado.a.rotulo ?? "").slice(0, 24) }, b: { valor: dado.b.valor.slice(0, 10), rotulo: (dado.b.rotulo ?? "").slice(0, 24) } };
  return null;
}

const frases = (t, max) =>
  String(t ?? "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= max);

/** Sem IA: título + frases inteiras do texto */
export function roteiroReserva(a) {
  const pool = [...new Set([...frases(a.subtitle, 170), ...frases(a.body, 170)])].slice(0, 3);
  return {
    titulo: a.title.slice(0, 60),
    blocos: [{ fala: a.title.replace(/[.!]$/, "") + "." }, ...pool.map((f) => ({ fala: f })), { fala: "Manda esse vídeo pra quem precisa saber disso." }],
    pergunta: "O que você acha disso?",
  };
}

export async function roteiroNarrado(a) {
  const texto = `${a.title}\n${a.subtitle}\n${a.body}`;
  if (!process.env.GEMINI_API_KEY) return roteiroReserva(a);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  const models = MODELOS;
  const contents = `Título: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\nVeículo de origem: ${a.source_name ?? "—"}\n\nTexto:\n${a.body.slice(0, 4000)}`;
  for (const model of models) {
    try {
      const r = await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction: SYSTEM, responseMimeType: "application/json", responseSchema: SCHEMA },
      });
      const s = JSON.parse(r.text);
      const blocos = (s.blocos ?? []).filter((b) => b?.fala?.trim()).slice(0, 6);
      if (blocos.length < 3) continue;
      return {
        titulo: String(s.titulo || a.title).slice(0, 60),
        // o 1º bloco divide a tela com a capa: sem quadro de dados
        blocos: blocos.map((b, i) => ({ fala: b.fala.trim(), dado: i === 0 ? null : checar(b.dado, texto) })),
        pergunta: String(s.pergunta || "O que você acha disso?").slice(0, 70),
      };
    } catch (e) {
      console.warn(`  (${model} falhou: ${String(e.message ?? e).slice(0, 120)})`);
    }
  }
  return roteiroReserva(a);
}
