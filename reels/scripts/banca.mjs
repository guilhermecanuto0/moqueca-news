// Banca de revisão do Correio do Itabira: nenhum reel de notícia vai ao ar sem o OK de todos.
//
//   1. Revisora de português   ortografia, concordância, crase, pronome ambíguo, frase boa de falar
//   2. Checador de fatos       tudo o que o reel diz está no texto de origem (nomes, cargos, órgãos, números, datas)
//   3. Ética e jurídico        presunção de inocência, ECA, vítimas, sensacionalismo, crédito, nada de mandar ao concorrente
//   4. Editor de redes         1ª frase de efeito e verdadeira, manchete inteira, pedido de compartilhar
//   5. Editor de legenda       a legenda do post (fatos, fonte, chamada, hashtags de Cachoeiro)
//   6. Inspetor técnico        o vídeo pronto: tamanho, duração, som, tela preta, silêncio (sem IA)
//   7. Editor-chefe            corrige o que os juízes apontam e manda de volta à banca (até 2 rodadas)
//
// Problema "grave" que sobra depois das correções: o reel não sai (a máquina tenta a próxima notícia).
// Sem IA disponível, a banca não tem como julgar: o reel também não sai.
import "./env.mjs";
import { spawnSync } from "child_process";
import { novaIA } from "./ia.mjs";
import { MODELOS } from "./modelos.mjs";

// para julgar, o modelo mais cuidadoso primeiro
const MODELOS_BANCA = [...new Set(["gemini-2.5-flash", ...MODELOS])];

const PARECER = {
  type: "object",
  properties: {
    aprovado: { type: "boolean" },
    problemas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          gravidade: { type: "string", enum: ["grave", "leve"] },
          trecho: { type: "string", description: "o trecho exato com problema" },
          motivo: { type: "string" },
          correcao: { type: "string", description: "como o trecho deve ficar" },
        },
        required: ["gravidade", "trecho", "motivo", "correcao"],
      },
    },
  },
  required: ["aprovado", "problemas"],
};

const COMUM = `Você faz parte da banca de revisão do Correio do Itabira, perfil de notícias de Cachoeiro de Itapemirim e do Sul do
Espírito Santo no Instagram. O projeto é sério: um erro publicado mancha o nome do jornal. Seja rigoroso e objetivo.
"grave" = não pode ir ao ar assim (erro de fato, erro de português visível, risco jurídico, frase ambígua que muda o sentido).
Gosto, estilo, concisão, repetição, gancho genérico ou "faltou dar mais informação" NUNCA são graves: são leves.
"leve" = dá para melhorar, mas não impede. Aponte só problemas reais; se estiver tudo certo, aprovado = true e lista vazia.
A "correcao" é o trecho já reescrito, pronto para substituir o original. Responda em JSON.`;

export const JUIZES = {
  portugues: {
    nome: "Revisora de português",
    papel: `Você é a revisora de português (norma culta do Brasil, mas texto de rádio, falado).
Confira: ortografia e acentos; concordância verbal e nominal; regência e crase; pontuação que muda a leitura; repetição
de palavras; e principalmente PRONOMES AMBÍGUOS: "ele/ela/dele/dela/seu/sua" que possam apontar para mais de um
substantivo. Ex.: "Esta cachoeira tem nome de mulher. E, por trás dele, um engenheiro" é ambíguo (dele = nome? = a
cachoeira?): o certo é repetir o substantivo ("por trás do nome"). Frases que soam estranhas em voz alta também contam.
Manchete cortada no meio, palavra truncada ou frase sem fim é grave.`,
  },
  fatos: {
    nome: "Checador de fatos",
    papel: `Você é o checador de fatos. Compare CADA afirmação do reel com o texto de origem.
Grave: qualquer nome, cargo, órgão (ex.: trocar Guarda Civil por Polícia Rodoviária Federal), número, data, lugar ou
relação de causa que não esteja no texto ou que esteja diferente; exagero que o texto não sustenta; dado na tela que
não bate com a fala. Cargo e fase do caso (investigação, inquérito, denúncia, réu, condenação) têm que bater com o
texto: "investigado" não vira "acusado" nem "condenado". "Ontem", "hoje" e dias da semana só se o texto disser. Leve: imprecisão pequena que não muda o sentido.`,
  },
  etica: {
    nome: "Ética e jurídico",
    papel: `Você é o editor de ética e o advogado do jornal.
Grave:
- tratar suspeito como culpado (o certo é "suspeito", "investigado", "preso suspeito de", "segundo a polícia");
- ADOLESCENTE: nunca "preso", "suspeito", "traficante" nem "bandido"; o certo é "apreendido" por "ato infracional".
  Nada que permita identificar criança ou adolescente envolvido ou vítima (nome, apelido, escola, rua, bairro, parente: ECA);
- expor vítima de violência sexual; detalhar método de suicídio; sensacionalismo com morte ou tragédia;
- acusação SEM ATRIBUIÇÃO: toda acusação diz quem afirma ("segundo o MP", "de acordo com a PM", "a Câmara aprovou parecer");
- se o texto de origem traz a versão do acusado (defesa, prefeitura, ex-prefeito), ela PRECISA aparecer; nunca diga
  "não respondeu" se o texto não disser isso;
- título ou 1ª frase que condena: o fato institucional vem no lugar da conduta ("Câmara rejeita contas do ex-prefeito",
  nunca "ex-prefeito gastou mal"); a frase de efeito com acusação já vem atribuída;
- opinião do jornal: adjetivos de juízo ("escândalo", "vergonha", "farra", "absurdo", "bandido"), pergunta que insinua culpa,
  verbo que editorializa ("confessou", "admitiu") quando o texto não diz isso;
- afirmação que pode ser difamação; mandar ler em outro site ou citar link de concorrente. A fonte precisa ser citada ao menos uma vez.`,
  },
  redes: {
    nome: "Editor de redes",
    papel: `Você é o editor de redes sociais. O reel abre com a 1ª frase em letra grande, sozinha na tela.
Confira: a 1ª frase é de efeito, curta (até ~12 palavras), termina em ponto e é VERDADEIRA (nada de caça-clique que o
texto não sustente); a manchete está inteira e faz sentido sozinha; o fim pede para mandar o vídeo a quem precisa saber,
de forma natural (em notícia de dinheiro público ou conflito no município, o fim pode ser, em vez disso, uma pergunta neutra
ao morador terminada em "Comenta aqui."; isso está certo). Gancho fraco, genérico ou sem urgência é SEMPRE leve; só é grave gancho mentiroso ou manchete truncada.
O tamanho da 1ª frase é conferido pelas regras fixas: nunca aponte tamanho de frase.`,
  },
  legenda: {
    nome: "Editor de legenda",
    papel: `Você é o editor da legenda do post. Confira: manchete em caixa-alta na 1ª linha; 1 ou 2 frases só com fatos do
texto de origem; linha pedindo para mandar o vídeo a quem precisa saber; linha "👉 Siga @correiodoitabira…" (é a
chamada fixa do perfil, nunca é problema); em notícia de dinheiro público ou conflito no município, pode haver uma
linha "💬 <pergunta neutra> Comenta aqui." (está certo, desde que a pergunta não insinue culpa); "Fonte: <veículo>."; hashtags com
#cachoeirodeitapemirim #cachoeiro #sulcapixaba; nenhum link nem pedido para ler em outro site. Erro de fato ou de
português é grave.`,
  },
};

function ia() {
  if (!process.env.GEMINI_API_KEY) throw new Error("Banca sem IA (GEMINI_API_KEY ausente): o reel não sai sem revisão");
  return novaIA();
}

// modelos que já gastaram a cota do dia nesta execução: nem tenta de novo
const esgotados = new Set();
const porDia = (e) => /PerDay|per day|daily/i.test(String(e?.message ?? e));
const limite = (e) => /429|RESOURCE_EXHAUSTED/.test(String(e?.message ?? e));

async function perguntar(system, contents, schema) {
  const cliente = ia();
  let ultimo;
  for (const model of MODELOS_BANCA) {
    // limite por minuto (429 sem ser o do dia): espera e tenta de novo o mesmo modelo
    for (const espera of [0, 20e3, 45e3]) {
      if (esgotados.has(model)) break;
      if (espera) await new Promise((ok) => setTimeout(ok, espera));
      try {
        const r = await cliente.models.generateContent({
          model,
          contents,
          config: { systemInstruction: system, responseMimeType: "application/json", responseSchema: schema, temperature: 0, httpOptions: { timeout: 90e3 } },
        });
        return JSON.parse(r.text);
      } catch (e) {
        ultimo = e;
        if (porDia(e)) esgotados.add(model);
        if (!limite(e)) break;
      }
    }
  }
  throw new Error(`Banca sem IA disponível (${String(ultimo?.message ?? ultimo).slice(0, 80)}): o reel não sai sem revisão`);
}

const ontem = () => new Date(Date.now() - 864e5).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" });
const quando = (d) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
// "hoje", "amanhã", "nesta sexta": a banca precisa saber quando o reel vai ao ar e quando a notícia saiu
const fonteDe = (a) =>
  `O REEL VAI AO AR: ${quando(Date.now())}.${a.published_at ? ` A notícia de origem foi publicada em ${quando(a.published_at)}.` : ""}
Palavras de tempo: "hoje", "amanhã", "ontem", "nesta sexta", "neste sábado" precisam estar certas na data em que o reel vai
ao ar; se não estiverem, é grave: troque pela data ("na sexta, dia 4") ou pelo tempo certo.
Dia da semana COM a data do mês ("na sexta-feira, dia 4", "no sábado (5)", "na última sexta-feira, dia 4") que bate com o
calendário é SEMPRE correto e NUNCA é problema, mesmo que o fato tenha sido dias antes. "Ontem" só é certo se for o dia anterior
à data em que o reel vai ao ar (${ontem()}).\n\nTEXTO DE ORIGEM (${a.source_name ?? "veículo"}${a.city ? `, ${a.city}` : ""}):\n${a.title}\n${a.subtitle ?? ""}\n\n${String(a.body ?? "").slice(0, 6000)}`;

/** Checagens que não precisam de IA (valem antes de qualquer juiz) */
export function checagensFixas(tipo, peca) {
  const p = [];
  const textos = JSON.stringify(peca);
  if (/https?:\/\/|www\.|\.com\.br/i.test(textos)) p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: "link", motivo: "link no reel ou na legenda", correcao: "tirar o link" });
  if (/leia (a )?mat[ée]ria|acesse o site|no site d[oa]/i.test(textos)) p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: "leia/site", motivo: "manda o público a outro site", correcao: "tirar" });
  const titulo = peca.titulo ?? peca.hook;
  if (titulo && /\s(de|da|do|das|dos|em|no|na|nos|nas|num|numa|e|a|o|ao|aos|à|às|com|para|pra|por|pelo|pela|após|sobre|entre|até|sem|que)$/i.test(titulo.trim()))
    p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: titulo, motivo: "manchete termina em preposição/artigo (cortada)", correcao: "manchete completa" });
  // ECA: adolescente nunca é "preso", "suspeito" nem "traficante"
  if (/\b(adolescente|menor de idade|menor|garoto|garota|jovem de 1[2-7] anos)\b[^.]{0,80}\b(pres[oa]|suspeit[oa]|traficante|bandido|criminoso)\b|\b(pres[oa]|suspeit[oa]|traficante)\b[^.]{0,40}\badolescente\b/i.test(textos))
    p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: "adolescente", motivo: "adolescente tratado como preso/suspeito (ECA): o certo é 'apreendido' por 'ato infracional'", correcao: "adolescente apreendido por ato infracional" });
  const juizo = textos.match(/\b(esc[âa]ndalo|vergonha|farra|absurdo|bandid[oa]s?|marginal|meliante|vagabund[oa])\b/i);
  if (juizo) p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: juizo[0], motivo: "palavra de juízo: o jornal não opina", correcao: "descrever o fato, com atribuição" });
  if (tipo === "narrado") {
    const primeira = String(peca.blocos?.[0]?.fala ?? "").split(/(?<=[.!?])\s/)[0];
    const n = primeira.split(/\s+/).filter(Boolean).length;
    if (n < 3 || n > 16) p.push({ juiz: "Regras fixas", gravidade: n > 16 ? "grave" : "leve", trecho: primeira, motivo: `1ª frase com ${n} palavras (o ideal são 4 a 12)`, correcao: "frase de efeito curta" });
  }
  if (tipo === "legenda") {
    for (const h of ["#cachoeirodeitapemirim", "#cachoeiro", "#sulcapixaba"])
      if (!String(peca.texto).toLowerCase().includes(h)) p.push({ juiz: "Regras fixas", gravidade: "grave", trecho: h, motivo: "hashtag fixa ausente", correcao: h });
  }
  return p;
}

const JUIZES_DE = { narrado: ["portugues", "fatos", "etica", "redes"], cartao: ["portugues", "fatos", "etica", "redes"], legenda: ["portugues", "fatos", "etica", "legenda"] };

// Para caber na cota grátis da IA: o checador de fatos julga sozinho; os outros sentam juntos, cada um com seu parecer.
const PARECER_MESA = {
  type: "object",
  properties: {
    pareceres: {
      type: "array",
      items: {
        type: "object",
        properties: { juiz: { type: "string" }, aprovado: { type: "boolean" }, problemas: PARECER.properties.problemas },
        required: ["juiz", "aprovado", "problemas"],
      },
    },
  },
  required: ["pareceres"],
};

async function julgar(tipo, peca, a) {
  const contents = `${fonteDe(a)}\n\nPEÇA PARA REVISAR (${tipo === "legenda" ? "legenda do post" : tipo === "cartao" ? "reel em cartões, sem narração" : "narração do reel, em blocos; \"dado\" é o quadro que aparece na tela"}):\n${JSON.stringify(peca, null, 1)}`;
  const mesa = JUIZES_DE[tipo].filter((k) => k !== "fatos");
  const [fatos, outros] = await Promise.all([
    perguntar(`${COMUM}\n\n${JUIZES.fatos.papel}`, contents, PARECER).then((r) => (r.problemas ?? []).map((x) => ({ ...x, juiz: JUIZES.fatos.nome }))),
    perguntar(
      `${COMUM}\n\nA banca está reunida: responda com um parecer SEPARADO de cada um destes juízes, cada um olhando só a sua parte.\n\n${mesa
        .map((k) => `### ${JUIZES[k].nome}\n${JUIZES[k].papel}`)
        .join("\n\n")}`,
      contents,
      PARECER_MESA,
    ).then((r) => {
      const ps = r.pareceres ?? [];
      // um juiz que não deu parecer não pode contar como aprovação
      const faltam = mesa.map((k) => JUIZES[k].nome).filter((n) => !ps.some((x) => x.juiz?.toLowerCase().includes(n.split(" ")[0].toLowerCase())));
      if (faltam.length) throw new Error(`Banca incompleta (sem parecer de ${faltam.join(", ")}): o reel não sai sem revisão`);
      return ps.flatMap((x) => (x.problemas ?? []).map((y) => ({ ...y, juiz: x.juiz })));
    }),
  ]);
  return [...checagensFixas(tipo, peca), ...fatos, ...outros];
}

const FORMATO = {
  narrado: "{ titulo, blocos: [{ fala, tirarQuadro }], pergunta } — mesmo número de blocos, na mesma ordem; tirarQuadro = true quando a banca apontou problema no quadro (\"dado\") daquele bloco (o quadro não pode ser reescrito, só tirado)",
  cartao: "{ hook, stat, points: [{ kicker, text }], cta } — mesmo número de points; stat pode ficar igual",
  legenda: "{ texto }",
};

/** Editor-chefe: aplica as correções sem inventar nada */
async function corrigir(tipo, peca, problemas, a) {
  const system = `${COMUM}\n\nVocê é o editor-chefe. Reescreva a peça aplicando TODAS as correções apontadas pela banca, sem mudar o
que está certo e sem acrescentar nenhum fato que não esteja no texto de origem. Quando a banca diz que uma informação
não está no texto de origem (ou está diferente), APAGUE essa informação (ou copie-a exatamente como está no texto);
não tente reescrevê-la de outro jeito. Na dúvida, corte. Mantenha o formato ${FORMATO[tipo]}.
Responda só com a peça corrigida, em JSON.`;
  const contents = `${fonteDe(a)}\n\nPEÇA:\n${JSON.stringify(peca, null, 1)}\n\nAPONTAMENTOS DA BANCA:\n${problemas
    .map((x) => `- [${x.gravidade}] ${x.juiz}: "${x.trecho}" — ${x.motivo} → ${x.correcao}`)
    .join("\n")}`;
  const schemas = {
    narrado: { type: "object", properties: { titulo: { type: "string" }, blocos: { type: "array", items: { type: "object", properties: { fala: { type: "string" }, tirarQuadro: { type: "boolean" } }, required: ["fala"] } }, pergunta: { type: "string" } }, required: ["titulo", "blocos", "pergunta"] },
    cartao: {
      type: "object",
      properties: {
        hook: { type: "string" },
        stat: { type: "object", nullable: true, properties: { value: { type: "string" }, label: { type: "string" } } },
        points: { type: "array", items: { type: "object", properties: { kicker: { type: "string" }, text: { type: "string" } }, required: ["kicker", "text"] } },
        cta: { type: "string" },
      },
      required: ["hook", "points", "cta"],
    },
    legenda: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"] },
  };
  const novo = await perguntar(system, contents, schemas[tipo]);
  if (tipo === "narrado") {
    if (novo.blocos?.length !== peca.blocos.length) throw new Error("Editor-chefe mudou o número de blocos");
    // os quadros de dados já foram checados contra o texto: ficam como estavam, ou saem (nunca são reescritos)
    return {
      ...peca,
      titulo: novo.titulo,
      pergunta: novo.pergunta,
      blocos: peca.blocos.map((b, i) => ({ ...b, fala: novo.blocos[i].fala, ...(novo.blocos[i].tirarQuadro && { dado: null }) })),
    };
  }
  if (tipo === "cartao") {
    if (novo.points?.length !== peca.points.length) throw new Error("Editor-chefe mudou o número de cartões");
    return { ...peca, hook: novo.hook, cta: novo.cta, stat: peca.stat ? { ...peca.stat, label: novo.stat?.label ?? peca.stat.label } : null, points: novo.points };
  }
  return novo;
}

const linha = (x) => `    [${x.gravidade}] ${x.juiz}: "${String(x.trecho).slice(0, 90)}" — ${x.motivo}`;

/**
 * Passa a peça pela banca. Devolve a peça aprovada (talvez corrigida) ou lança erro com os problemas graves.
 * tipo: "narrado" (roteiro com blocos), "cartao" (roteiro de cartões) ou "legenda" ({ texto }).
 */
export async function revisar(tipo, peca, a, { rodadas = 2 } = {}) {
  console.log(`  banca (${tipo})…`);
  let atual = peca;
  for (let r = 0; ; r++) {
    const problemas = await julgar(tipo, atual, a);
    const graves = problemas.filter((x) => x.gravidade === "grave");
    if (!problemas.length || (!graves.length && r > 0)) {
      console.log(`  ✔ banca aprovou (${tipo}${r ? `, depois de ${r} ${r > 1 ? "correções" : "correção"}` : ""})`);
      return atual;
    }
    console.log(`  banca, rodada ${r + 1}: ${graves.length} grave(s), ${problemas.length - graves.length} leve(s)`);
    problemas.forEach((x) => console.log(linha(x)));
    if (r >= rodadas) {
      if (!graves.length) return atual;
      throw new Error(`Reprovado pela banca (${tipo}): ${graves.map((x) => `${x.juiz}: ${x.motivo}`).join(" | ").slice(0, 400)}`);
    }
    atual = await corrigir(tipo, atual, problemas, a);
  }
}

/** Inspetor técnico: o vídeo pronto, sem IA. Lança erro se algo estiver fora do padrão. */
export function inspecionarVideo(arquivo, { comVoz = true } = {}) {
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration,size", "-of", "json", arquivo], { encoding: "utf8" });
  const info = JSON.parse(probe.stdout || "{}");
  const v = info.streams?.find((s) => s.codec_type === "video");
  const temSom = info.streams?.some((s) => s.codec_type === "audio");
  const dur = Number(info.format?.duration ?? 0);
  const erros = [];
  if (!v || v.width !== 1080 || v.height !== 1920) erros.push(`tamanho ${v?.width}x${v?.height} (esperado 1080x1920)`);
  if (dur < 12 || dur > 90) erros.push(`duração ${dur.toFixed(1)} s`);
  if (comVoz && !temSom) erros.push("sem áudio");
  if (Number(info.format?.size ?? 0) < 400e3) erros.push("arquivo pequeno demais");
  const preto = spawnSync("ffmpeg", ["-v", "info", "-i", arquivo, "-vf", "blackdetect=d=0.4:pix_th=0.08", "-an", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const trechos = [...preto.matchAll(/black_start:([\d.]+)/g)].map((m) => Number(m[1]));
  if (trechos.length) erros.push(`tela preta em ${trechos.map((t) => t.toFixed(1)).join(", ")} s`);
  // tela vazia: o miolo do quadro (onde fica a foto) sem contorno E sem contraste por 2 s ou mais = cena sem imagem
  // (foto que não carregou, fundo liso). Foto real dá 5 a 25 de contorno; fundo liso dá 0 de contorno e quase 0 de
  // contraste. Foto noturna (céu escuro) tem pouco contorno mas tem contraste (estrelas, luzes): passa. Fora a tela final.
  const medir = (filtro, chave) =>
    !comVoz ? [] : [...(spawnSync("ffmpeg", ["-v", "error", "-i", arquivo, "-vf",
      `fps=1,crop=iw:ih*0.22:0:ih*0.40,scale=360:-1,format=gray,${filtro}signalstats,metadata=print:file=-`,
      "-an", "-f", "null", "-"], { encoding: "utf8" }).stdout ?? "").matchAll(new RegExp(`${chave}=([\\d.]+)`, "g"))].map((m) => Number(m[1]));
  const nitidez = medir("edgedetect=low=0.05:high=0.15,", "lavfi.signalstats.YAVG");
  const altos = medir("", "lavfi.signalstats.YMAX");
  const baixos = medir("", "lavfi.signalstats.YMIN");
  const liso = (i) => nitidez[i] < 1.5 && (altos[i] ?? 0) - (baixos[i] ?? 0) < 25;
  const vazios = [];
  for (let i = 1; i < nitidez.length && i < dur - 5; i++) if (liso(i) && liso(i - 1)) vazios.push(i - 1);
  if (vazios.length) erros.push(`cena sem imagem (tela lisa) a partir de ${vazios[0]} s`);
  if (comVoz && temSom) {
    const sil = spawnSync("ffmpeg", ["-v", "info", "-i", arquivo, "-af", "silencedetect=n=-50dB:d=2.5", "-vn", "-f", "null", "-"], { encoding: "utf8" }).stderr;
    // o fim (tela de encerramento) pode ser só música baixa: conta silêncio antes dos últimos 5 s
    const ini = [...sil.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1])).filter((t) => t < dur - 5);
    if (ini.length) erros.push(`silêncio longo em ${ini.map((t) => t.toFixed(1)).join(", ")} s`);
  }
  if (erros.length) throw new Error(`Reprovado pelo inspetor técnico: ${erros.join("; ")}`);
  console.log(`  ✔ inspetor técnico: ${dur.toFixed(1)} s, 1080x1920${temSom ? ", com som" : ""}, sem tela preta nem cena vazia`);
}
