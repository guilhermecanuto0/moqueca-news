// Roteiro do reel NARRADO de notícia: a IA escreve a narração em blocos curtos, só com fatos do texto.
// Trava: todo número que aparece num quadro de dados precisa existir no texto original.
import { novaIA } from "./ia.mjs";
import { MODELOS } from "./modelos.mjs";
import { ehPolemica } from "./regras.mjs";

const BLOCOS_PADRAO = "3 a 5 blocos de narração, na ordem. Total de 65 a 95 palavras (25 a 35 segundos).";
const esquema = (blocosDesc = BLOCOS_PADRAO) => ({
  type: "object",
  properties: {
    titulo: { type: "string", description: "Manchete da capa, até 55 caracteres (frase completa, nunca cortada), sentence case, sem ponto final" },
    blocos: {
      type: "array",
      description: blocosDesc,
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
});

const SYSTEM = `Você é o locutor do Correio do Itabira, perfil de notícias de Cachoeiro de Itapemirim e do Sul do Espírito Santo no Instagram.
Escreva a narração de um reel de 25 a 35 segundos sobre a notícia abaixo, em blocos curtos.
Regras:
- Use APENAS fatos do texto. Não invente números, nomes, datas nem declarações.
- O 1º bloco COMEÇA com uma frase de efeito curta, de 4 a 10 palavras, terminada em ponto: o fato mais forte, dito de forma
  que a pessoa pare de rolar. Ela aparece sozinha, em letra grande, na abertura. Prefira número ou consequência para quem
  mora aqui (ex.: "O Rio Itapemirim subiu 12 metros acima do normal.", "A Câmara rejeitou as contas do ex-prefeito.").
  NUNCA comece com data ("Em janeiro de 2020…") nem com o nome da cidade como sujeito vago ("Cachoeiro está com…").
  Depois dela, no mesmo bloco, vem uma segunda frase com o essencial. Sem "Você sabia", sem pergunta, sem exagero que o texto não sustente.
- Pronomes sem ambiguidade: se "ele/ela/dele/dela" puder se referir a mais de uma coisa, repita o substantivo.
- Os blocos seguintes trazem contexto, consequência e o que acontece agora. Não repita informação.
- Frases faladas, curtas, em português do Brasil, tom de rádio de cidade: direto, sóbrio, próximo.
- Cite a fonte uma vez ("segundo a Prefeitura", "segundo A Gazeta").
- Crime: presunção de inocência ("suspeito", "investigado", "segundo a polícia"); nada de rosto, nome ou apelido de quem não
  foi denunciado formalmente. ADOLESCENTE é "apreendido" por "ato infracional", nunca "preso" ou "suspeito", e nada que o
  identifique (nome, escola, rua, bairro, parente).
- Política e dinheiro público: toda acusação vem atribuída ("segundo o MP", "a Câmara aprovou parecer"); se o texto traz a
  versão do outro lado (defesa, prefeitura, ex-prefeito), ela entra. Conte o conflito com os dois lados; o jornal não opina
  (sem "escândalo", "vergonha", "farra", "absurdo", "bandido"). O fato institucional vem antes da conduta.
- O último bloco é sempre um pedido para mandar o vídeo a quem precisa saber, ligado ao assunto, numa frase curta (ex.: "Manda esse vídeo pra quem passa pela BR-101 todo dia.", "Manda pra quem mora em Alegre."). Pode vir depois de uma pergunta curta que puxe comentário sem acusar ninguém ("E você, o que acha?").
- Quadro de dados ("dado"): preencha em 1 ou 2 blocos sempre que o texto tiver números (valores em R$, porcentagens, datas, prazos, quantidades) ou uma lista curta. Copie o número exatamente como está no texto. Nunca invente.`;

/** Manchete de até 60 caracteres, cortada só entre palavras (nunca "…em mochil") */
export function manchete(t, max = 60) {
  const s = String(t).replace(/\s+/g, " ").trim().replace(/[.]$/, "");
  if (s.length <= max) return s;
  const corte = s.slice(0, max + 1).replace(/\s+\S*$/, "");
  return corte.replace(/[\s,;:–-]+(de|da|do|das|dos|em|no|na|nos|nas|num|numa|e|a|o|ao|aos|à|às|com|para|pra|por|pelo|pela|após|sobre|entre|até|sem|que)$/i, "").trim();
}

const digitos = (s) => (String(s).match(/\d+/g) ?? []).join(" ");
const normal = (s) => String(s).replace(/\s+/g, " ").toLowerCase();

/** Texto curto do quadro: inteiro ou nada (nunca "Grande Vitór") */
const cabe = (v, max) => {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  return t && t.length <= max ? t : null;
};

/** Remove quadros com números que não estão no texto de origem, ou que não cabem inteiros na tela */
function checar(dado, texto) {
  if (!dado?.tipo) return null;
  const fonte = normal(texto).replace(/\./g, "");
  const ok = (v) => (digitos(v) ? digitos(v).split(" ").every((n) => fonte.includes(n.replace(/^0+/, "") || "0")) : true);
  if (dado.tipo === "numero" && /\d/.test(dado.valor ?? "") && ok(dado.valor)) {
    const valor = cabe(dado.valor, 12), rotulo = cabe(dado.rotulo, 44);
    return valor && rotulo ? { tipo: "numero", valor, rotulo } : null;
  }
  if (dado.tipo === "lista" && dado.itens?.length >= 2 && dado.itens.every(ok)) {
    const itens = dado.itens.slice(0, 4).map((x) => cabe(x, 26));
    return itens.every(Boolean) ? { tipo: "lista", itens } : null;
  }
  if (dado.tipo === "comparacao" && ok(dado.a?.valor) && ok(dado.b?.valor)) {
    const a = { valor: cabe(dado.a?.valor, 10), rotulo: cabe(dado.a?.rotulo, 24) };
    const b = { valor: cabe(dado.b?.valor, 10), rotulo: cabe(dado.b?.rotulo, 24) };
    return a.valor && a.rotulo && b.valor && b.rotulo ? { tipo: "comparacao", a, b } : null;
  }
  return null;
}

/** Pergunta final inteira; se passar do tamanho, a padrão (nunca cortada no meio) */
const perguntaFinal = (p) => cabe(p, 80) ?? "O que você acha disso?";

const frases = (t, max) =>
  String(t ?? "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= max);

/** Sem IA: título + frases inteiras do texto */
export function roteiroReserva(a, { compartilhar = "Manda esse vídeo pra quem precisa saber disso." } = {}) {
  const pool = [...new Set([...frases(a.subtitle, 170), ...frases(a.body, 170)])].slice(0, 3);
  return {
    titulo: manchete(a.title),
    blocos: [{ fala: a.title.replace(/[.!]$/, "") + "." }, ...pool.map((f) => ({ fala: f })), { fala: compartilhar }],
    pergunta: "O que você acha disso?",
  };
}

/**
 * opts (outras marcas): system (instruções do locutor), blocos (descrição do tamanho), maxBlocos, compartilhar (frase da reserva).
 * Sem opts, o roteiro é o do Correio do Itabira.
 */
export async function roteiroNarrado(a, { system = SYSTEM, blocos: blocosDesc, maxBlocos = 6, compartilhar } = {}) {
  const texto = `${a.title}\n${a.subtitle}\n${a.body}`;
  const reserva = () => roteiroReserva(a, compartilhar ? { compartilhar } : undefined);
  if (!process.env.GEMINI_API_KEY) return reserva();
  const ai = novaIA();
  const models = MODELOS;
  const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" });
  // Correio, polêmica: o reel termina pedindo comentário (é o tema mais compartilhado, e quase ninguém comenta)
  const comenta =
    system === SYSTEM && ehPolemica(a)
      ? `\n\nEsta notícia é de dinheiro público ou conflito no município. O ÚLTIMO bloco (obrigatório, separado dos outros), em vez do pedido para mandar, é SÓ uma pergunta direta e neutra ao morador, que não insinue culpa, terminada em "Comenta aqui." (ex.: "E você, acha que esse dinheiro chegou a quem precisava? Comenta aqui."). A "pergunta" é essa mesma pergunta, sem o "Comenta aqui".`
      : "";
  const contents = `O reel vai ao ar hoje, ${agora}. Use "hoje", "amanhã" ou o dia da semana só se estiver certo nessa data; na dúvida, diga a data.\n\nTítulo: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\nVeículo de origem: ${a.source_name ?? "—"}\n\nTexto:\n${a.body.slice(0, 4000)}${comenta}`;
  // 2ª volta só se a 1ª esbarrou no limite por minuto da cota grátis (429)
  let limite = false;
  for (const [model, volta] of [...models.map((m) => [m, 1]), ...models.map((m) => [m, 2])]) {
    if (volta === 2 && !limite) break;
    if (volta === 2 && model === models[0]) await new Promise((ok) => setTimeout(ok, 30e3));
    try {
      const r = await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction: system, responseMimeType: "application/json", responseSchema: esquema(blocosDesc) },
      });
      const s = JSON.parse(r.text);
      const blocos = (s.blocos ?? []).filter((b) => b?.fala?.trim()).slice(0, maxBlocos);
      if (blocos.length < 3) continue;
      return {
        titulo: manchete(s.titulo || a.title),
        // o 1º bloco divide a tela com a capa: sem quadro de dados
        blocos: blocos.map((b, i) => ({ fala: b.fala.trim(), dado: i === 0 ? null : checar(b.dado, texto) })),
        pergunta: perguntaFinal(s.pergunta),
      };
    } catch (e) {
      if (/429|RESOURCE_EXHAUSTED/.test(String(e.message ?? e))) limite = true;
      console.warn(`  (${model} falhou: ${String(e.message ?? e).slice(0, 120)})`);
    }
  }
  return reserva();
}
