// Escolhe sozinho a notícia com mais cara de "viralizar" no Instagram capixaba e posta o reel.
// Rodado pelo GitHub Actions em horários fixos. Uso: node scripts/auto-reel.mjs [--marca correio] [--formato narrado] [--vaga 08:00] [--urgente] [--simular]
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { novaIA } from "./ia.mjs";
import { gerarEPostar, publicar, publicarStory } from "./post-reel.mjs";
import { setReelStatus } from "./reel-status.mjs";
import { fracaMoqueca, marcaDosArgs } from "./marcas.mjs";
import { GRADES, horaDaVaga, quandoCuriosidade, quandoNoticia } from "./agenda.mjs";
import { MODELOS } from "./modelos.mjs";
import { ehPolemica, ehCrime, ehTempoComum, ehTempoExtremo } from "./regras.mjs";
import { ehServico, ehUrgente, cabe, contar, testeLigado, desligarTeste, anotarTeste, testesRecentes } from "./viral.mjs";

const simulate = process.argv.includes("--simular");
const marca = marcaDosArgs();
// cartao (padrão) | narrado (notícia com voz) | pauta (só confere as curiosidades do dia)
const FORMATO = process.argv.includes("--formato") ? process.argv[process.argv.indexOf("--formato") + 1] : "cartao";
// hora de Brasília em que a notícia vai ao ar (grade do Correio, em agenda.mjs); sem ela, publica na hora
const VAGA = process.argv.includes("--vaga") ? process.argv[process.argv.indexOf("--vaga") + 1] || null : null;
// --urgente: roda de hora em hora, fora da grade; só posta fato grave das últimas 3 horas
const URGENTE = process.argv.includes("--urgente");
// grade de horários da marca (agenda.mjs)
const GRADE = GRADES[marca.id] ?? GRADES.correio;
const VAGAS_CURIOSIDADE = GRADE.curiosidade;
const VAGAS_NOTICIA = GRADE.noticia;
if (VAGA && !VAGAS_NOTICIA[VAGA]) throw new Error(`Vaga desconhecida: ${VAGA}`);
const moqueca = marca.id === "moqueca";
// marcas que geram o próprio reel narrado aqui (moqueca e Vargem Alta Agora); o Correio gera dentro de gerarEPostar
const NARRADO_PROPRIO = { moqueca: "./narrado-moqueca.mjs", vargem: "./narrado-vargem.mjs" }[marca.id];
// curiosidades: Correio e Vargem; o moqueca só com MOQUECA_CURIOSIDADES=1 (desligado em 10/12/2026: 12–118 views)
const COM_CURIOSIDADES = marca.id === "correio" || marca.id === "vargem" || (moqueca && process.env.MOQUECA_CURIOSIDADES === "1");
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
    .select(`title,category,${c.atualizado},${c.post}`)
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

/**
 * Casos que viralizaram no moqueca nos últimos 21 dias (eram 4, mas em dez/2026 o WoopSocial passou a entregar as
 * views com mais de uma semana de atraso e a lista ficava vazia). Exemplo (dez/2026: o caso do padre em Vila Velha foi de ~200 views
 * para 8.083 na 3ª notícia, a da prisão). Novidade num desses casos fura a fila e não é barrada como "mesmo fato".
 */
const GENERICAS = /^(polic|preso|presa|prisa|homem|mulhe|morre|morte|cidad|bairr|grand|vitor|vila|velha|serra|caria|guara|linha|onibu|apos|esta|sera|anos|tiros|assas|baleo|balea|suspe|guard|munic|baixo|guand|minis|quart|manda|organ|crimi|trafi|agred|agres|compa|jovem|dupla|opera|inves|justi|denun|capix|estad|gover|local|acide|ferid|bra[sz]i.?)$/;
async function casosVirais() {
  if (!moqueca || !process.env.WOOPSOCIAL_API_KEY) return [];
  try {
    const woop = async (rota) => {
      const res = await fetch(`https://api.woopsocial.com/v1${rota}`, {
        headers: { Authorization: `Bearer ${process.env.WOOPSOCIAL_API_KEY?.trim()}` },
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error(`WoopSocial ${res.status}`);
      return res.json();
    };
    const projectId = process.env.WOOPSOCIAL_PROJECT_ID || (await woop("/projects"))[0]?.id;
    const alvo = marca.perfil.replace(/^@/, "").toLowerCase();
    const conta = (await woop(`/social-accounts?projectId=${projectId}`)).find(
      (x) => x.platform === "INSTAGRAM" && String(x.username ?? "").toLowerCase() === alvo,
    );
    if (!conta) return [];
    const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const q = new URLSearchParams({ startDate: d(21), endDate: d(0), sortBy: "views", socialAccountId: conta.id, platform: "INSTAGRAM", limit: "100" });
    const posts = ((await woop(`/social-account-posts/analytics?${q}`)).socialAccountPosts ?? []).filter((p) => p.text && p.metrics?.views != null);
    const views = posts.map((p) => p.metrics.views).sort((a, b) => a - b);
    const mediana = views[Math.floor(views.length / 2)] ?? 0;
    const corte = Math.max(500, 4 * mediana);
    return posts
      .filter((p) => p.metrics.views >= corte)
      // compara com o título e o começo da legenda (onde estão os nomes: "padre Paulo Régis Silvestre")
      .map((p) => ({ titulo: p.text.split("\n")[0].replace(/^.*?\|\s*/, ""), texto: p.text.split(/\n\s*📲/)[0].slice(0, 400), views: p.metrics.views }));
  } catch (e) {
    console.warn(`  (casos virais: ${e.message.slice(0, 120)})`);
    return [];
  }
}
/**
 * Mesmo caso (não necessariamente o mesmo fato): fora as palavras genéricas de polícia e lugar, 2 em comum com o título
 * do reel que viralizou ou 3 com o título e o começo da legenda (com 21 dias de casos, 2 na legenda casava coisa sem relação)
 */
function mesmoCaso(titulo, caso) {
  const fortes = (t) => new Set([...raizes(t)].filter((w) => !GENERICAS.test(w)));
  const x = [...fortes(titulo)];
  const comuns = (t) => { const y = fortes(t); return x.filter((w) => y.has(w)).length; };
  return comuns(caso.titulo) >= 2 || comuns(caso.texto) >= 3;
}
/** Quase o mesmo título: aí é repetição, mesmo num caso viral */
function quaseIgual(a, b) {
  const [x, y] = [raizes(a), raizes(b)];
  return [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size) >= 0.8;
}
let VIRAIS = [];

/**
 * A foto da notícia vai segurar o público? (moqueca, 10/12/2026: foto real do fato 10–18 s de tempo médio;
 * foto ilustrativa do acervo, usada quando o site da fonte recusa o download, 5 s; foto escura 3 s e 11 views)
 * Devolve null se a foto é boa, ou o motivo.
 */
const UA_FOTO = { "User-Agent": "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0)" };
async function problemaDaFoto(a) {
  if (!a.image_url) return "sem foto";
  try {
    const res = await fetch(a.image_url, { headers: UA_FOTO, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return `foto recusada (${res.status}): sairia ilustrativa`;
    const { default: sharp } = await import("sharp");
    const { channels } = await sharp(Buffer.from(await res.arrayBuffer())).greyscale().stats();
    if (channels[0].mean < 70) return `foto escura (brilho ${Math.round(channels[0].mean)})`;
    return null;
  } catch (e) {
    return `foto não baixou (${String(e.message ?? e).slice(0, 40)})`;
  }
}

/**
 * Ordem de prioridade, mais duas listas: serviço (vai só para o story) e urgentes (fora da grade).
 * Sem IA: nota e horário, e as palavras de viral.mjs.
 */
async function rank(list, posted) {
  const reserva = { ordem: list, servico: new Set(list.filter(ehServico).map((a) => a.id)), urgentes: new Set(list.filter(ehUrgente).map((a) => a.id)) };
  if (!process.env.GEMINI_API_KEY) return reserva;
  const ai = novaIA();
  const models = MODELOS;
  const contents = [
    `Vai ao ar: ${br(VAGA ? (quandoNoticia(VAGA) ?? new Date()) : new Date())}`,
    "",
    ...(VIRAIS.length
      ? ["Casos que VIRALIZARAM no perfil nos últimos dias (novidade nesses casos é prioridade máxima: prisão, achado, vídeo novo, desfecho):", ...VIRAIS.map((v) => `- ${v.titulo} (${v.views} views)`), ""]
      : []),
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
          responseSchema: {
            type: "object",
            properties: {
              ids: { type: "array", items: { type: "string" } },
              servico: { type: "array", items: { type: "string" }, description: "IDs de serviço e agenda: vagas, cursos, feiras, vacinação, eventos, inscrições, homenagens" },
              urgentes: { type: "array", items: { type: "string" }, description: "IDs de fatos graves que acabaram de acontecer e mexem com a cidade agora. Em geral nenhum." },
            },
            required: ["ids", "servico", "urgentes"],
          },
        },
      });
      const resp = JSON.parse(r.text);
      const byId = new Map(list.map((a) => [a.id, a]));
      const ranked = (resp.ids ?? []).map((id) => byId.get(id)).filter(Boolean);
      if (ranked.length)
        return {
          ordem: [...new Set([...ranked, ...list])],
          // as palavras valem junto com a IA: serviço óbvio nunca vira reel
          servico: new Set([...(resp.servico ?? []), ...reserva.servico]),
          // urgente precisa das duas coisas: a IA achar e o texto ter palavra de fato grave
          urgentes: new Set((resp.urgentes ?? []).filter((id) => reserva.urgentes.has(id))),
        };
    } catch (e) {
      console.warn(`(${model}: ${String(e.message ?? e).slice(0, 100)})`);
    }
  }
  return reserva; // sem IA: nota e horário (já vem na ordem abaixo)
}

/**
 * Duas curiosidades por dia, nos melhores horários. Toda execução confere as duas vagas e agenda a que faltar:
 * se uma execução falhar, a seguinte resolve.
 */
async function curiosidadesDoDia() {
  const { proximaPauta, narradoPauta, marcarPautaPostada, conferirPautas, baixarPronto, legendaPauta, comprimir } = await import(
    NARRADO_PROPRIO ?? "./narrado.mjs"
  );
  const { publicar, situacaoPost } = await import("./post-reel.mjs");
  // reel de teste recusado depois de agendado: desliga o teste (a pauta volta à fila logo abaixo)
  for (const t of await testesRecentes()) if ((await situacaoPost(t.post)) === "FAILED" && !simulate) await desligarTeste(`post ${t.post} falhou`);
  const { vagasFeitas } = await conferirPautas(situacaoPost, { gravar: !simulate });
  // Correio: reel de teste suspenso até uns 300 seguidores (o teste não aparece no perfil, e quase todo o alcance
  // de um perfil novo já vem de quem não segue). Para religar, tire a condição do Correio.
  // moqueca também (dez/2026): 100% do alcance já vem de quem não segue, e com 1 curiosidade por dia ela iria sempre como teste
  let teste = marca.id === "correio" || marca.id === "vargem" || moqueca ? false : await testeLigado();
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
    // a do almoço sai como reel de teste (primeiro para quem não segue); a da noite, normal, para quem segue
    const comoTeste = teste && vaga === VAGAS_CURIOSIDADE[0];
    let postId;
    try {
      postId = await publicar({ marca, video, legenda: legendaPauta(pauta), quando, teste: comoTeste });
      if (comoTeste) await anotarTeste(postId);
    } catch (e) {
      if (!comoTeste || !/WoopSocial 4\d\d/.test(e.message)) throw e;
      await desligarTeste(e.message);
      teste = false;
      postId = await publicar({ marca, video, legenda: legendaPauta(pauta), quando });
    }
    await marcarPautaPostada(pauta.id, postId, quando ?? new Date(), vaga);
    if (moqueca) await (await import("./narrado-moqueca.mjs")).guardarVideo(postId, video);
    // o mesmo vídeo no story, 20 min depois: quem segue vê mesmo sem abrir os reels
    if (await cabe("curiosidade")) {
      if (await publicarStory({ marca, video, quando })) await contar("curiosidade");
    }
  }
}

/**
 * Fora da grade: fato grave das últimas 3 horas sai na hora (no máximo 3 por dia), com story logo depois.
 * Se uma vaga da grade está a menos de 40 min, deixa para ela (a notícia já vai no topo da lista).
 */
async function urgente({ ordem, urgentes }) {
  const recentes = ordem.filter((a) => urgentes.has(a.id) && Date.now() - new Date(a.created_at) < 3 * 3600e3);
  if (!recentes.length) return console.log("Nada urgente agora.");
  console.log("Urgente:", recentes.map((a) => a.title).join(" | "));
  if (!(await cabe("urgente"))) return console.log("Já saíram os urgentes do dia.");
  const pertoDaGrade = Object.keys(VAGAS_NOTICIA).some((v) => {
    const falta = horaDaVaga(v) - Date.now();
    return falta > -10 * 60e3 && falta < 40 * 60e3;
  });
  if (pertoDaGrade) return console.log("Vaga da grade daqui a pouco: ela leva a notícia.");
  if (simulate) return;
  for (const a of recentes.slice(0, 2)) {
    try {
      console.log(`\n▶ Urgente: ${a.title}`);
      // Correio: narrado (rende ~4x o cartão; se a voz falhar, gerarEPostar cai no cartão)
      const quando = quandoNoticia(null);
      const r = await gerarEPostar(a.id, { status: true, marca, formato: marca.id === "correio" ? "narrado" : "cartao", quando });
      await contar("urgente");
      if (await cabe("destaque")) if (await publicarStory({ marca, video: r.video, quando, atraso: 10 })) await contar("destaque");
      return;
    } catch (e) {
      console.error(`✖ ${e.message}`);
      await setReelStatus(a.id, "erro", {}, marca).catch(() => {});
    }
  }
  process.exit(1);
}

/**
 * moqueca, fim do dia: o resumo do dia e os 2 reels mais vistos das últimas 24 h vão para o story de quem segue.
 * WoopSocial não faz enquete em story: a pergunta fica na tela final do resumo.
 */
async function storiesDaNoite() {
  const { narradoResumo, comprimir, baixarVideo } = await import("./narrado-moqueca.mjs");
  const depois = (hhmm, min = 10) => new Date(Math.max(horaDaVaga(hhmm).getTime(), Date.now() + min * 60e3));
  if (simulate) console.log("Stories da noite: resumo do dia + 2 mais vistos (simulação: só lista os mais vistos).");
  else if (await cabe("resumo")) {
    try {
      const { out } = await narradoResumo();
      if ((await publicar({ marca, video: comprimir(out), legenda: "", quando: depois("21:40"), tipo: "STORY" }))) await contar("resumo");
    } catch (e) {
      console.warn(`  (resumo do dia não saiu: ${e.message.slice(0, 160)})`);
    }
  }
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const q = new URLSearchParams({ startDate: ontem, endDate: hoje, sortBy: "views", platform: "INSTAGRAM", limit: "40" });
    const res = await fetch(`https://api.woopsocial.com/v1/social-account-posts/analytics?${q}`, {
      headers: { Authorization: `Bearer ${process.env.WOOPSOCIAL_API_KEY?.trim()}` },
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`WoopSocial ${res.status}`);
    const posts = ((await res.json()).socialAccountPosts ?? []).filter((p) => Date.now() - new Date(p.deliveryCompletedAt ?? 0) < 26 * 3600e3);
    const horarios = ["22:20", "22:40"]; // depois do reel das 22:00
    for (const p of posts) {
      if (!(await cabe("maisVistos"))) break;
      const video = await baixarVideo(p.postId); // só existe para reels do moqueca (os do Correio ficam de fora)
      if (!video) continue;
      console.log(`Mais visto → story: post ${p.postId} (${p.metrics?.views ?? "?"} views)`);
      if (simulate) break;
      await publicar({ marca, video, legenda: "", quando: depois(horarios.shift() ?? "23:00"), tipo: "STORY" });
      await contar("maisVistos");
    }
  } catch (e) {
    console.warn(`  (mais vistos não saíram: ${e.message.slice(0, 160)})`);
  }
}

/** Reel narrado do moqueca e do Vargem: gerado aqui; se a voz falhar, o moqueca sai como cartão (o Vargem não tem cartão) */
async function videoNarradoMoqueca(id) {
  try {
    const { narradoNoticia, comprimir } = await import(NARRADO_PROPRIO);
    return comprimir((await narradoNoticia(id)).out);
  } catch (e) {
    console.warn(`  (narrado falhou: ${e.message.slice(0, 200)}; seguindo com o cartão)`);
    return undefined;
  }
}

async function main() {
  const correio = marca.id === "correio";
  if (COM_CURIOSIDADES && !URGENTE) {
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
  VIRAIS = await casosVirais();
  if (VIRAIS.length) console.log(`Casos virais: ${VIRAIS.map((v) => `${v.titulo} (${v.views})`).join(" · ")}`);
  const doCaso = (a) => !fracaMoqueca(a) && VIRAIS.some((v) => mesmoCaso(a.title, v));
  const list = (await candidates()).filter((a) =>
    doCaso(a) ? !posted.some((p) => quaseIgual(a.title, p.title)) : !posted.some((p) => mesmoFato(a.title, p.title)),
  );
  if (!list.length) {
    console.log("Nenhuma notícia nova com foto para virar reel.");
    return;
  }
  const r = await rank(list, posted);
  // moqueca: nacional, economia e serviço só saem quando não há notícia local mais forte (dez/2026: 0 de 21 passou de 500 views)
  if (moqueca) r.ordem = [...r.ordem.filter((a) => !fracaMoqueca(a)), ...r.ordem.filter(fracaMoqueca)];
  // novidade de caso viral vai na frente, seja qual for a ordem da IA
  if (VIRAIS.length) r.ordem = [...r.ordem.filter(doCaso), ...r.ordem.filter((a) => !doCaso(a))];
  // moqueca, entre as 6 primeiras: foto escura vai para o fim da fila (3 s, 11 views); foto que sairia ilustrativa
  // só cede o lugar às de foto boa dessas 6 (5 s, mas views na média: o tema ainda pesa mais). Caso policial com
  // foto recusada também vai para o fim: não sai com imagem ilustrativa (vale até para caso viral).
  if (moqueca) {
    const topo = r.ordem.slice(0, 6);
    const resto = r.ordem.slice(6);
    const boas = [], ilustrativas = [], escuras = [];
    for (const a of topo) {
      let motivo = await problemaDaFoto(a);
      if (motivo && doCaso(a) && !ehCrime(a)) motivo = null;
      if (motivo) console.log(`  (foto fraca: ${a.title.slice(0, 60)} — ${motivo})`);
      (motivo?.startsWith("foto escura") || (motivo && ehCrime(a)) ? escuras : motivo ? ilustrativas : boas).push(a);
    }
    r.ordem = [...boas, ...ilustrativas, ...resto, ...escuras];
  }
  // Correio: polêmica local (dinheiro público, Câmara x prefeito) nunca vai só para o story
  // nem tempo extremo (alerta, cheia, ilhados, desabrigados): esse é notícia, não serviço
  if (correio) for (const a of list) if (ehPolemica(a) || ehTempoExtremo(a)) r.servico.delete(a.id);
  // Correio: tempo sem extremo (previsão, frio, nível do rio sem cheia) rende pouco: vai para o story (dez/2026)
  if (correio) for (const a of list) if (ehTempoComum(a) && !r.urgentes.has(a.id)) r.servico.add(a.id);
  if (URGENTE) return urgente(r);
  // no Correio, notícia de serviço não vira reel: vai para o story
  const fortes = correio ? r.ordem.filter((a) => !r.servico.has(a.id)) : r.ordem;
  const fracas = correio ? r.ordem.filter((a) => r.servico.has(a.id)) : [];
  const marcaDe = (a) => (r.servico.has(a.id) ? " [serviço → story]" : r.urgentes.has(a.id) ? " [urgente]" : "");
  console.log("Ordem escolhida:");
  r.ordem.slice(0, 6).forEach((a, i) => console.log(`  ${i + 1}. [${a.category}] nota ${a.relevance} · ${a.title}${correio ? marcaDe(a) : ""}`));
  if (simulate) return;
  const quando = VAGA ? quandoNoticia(VAGA) : null;
  // a vaga pode ser chamada duas vezes (relógio + agendador do GitHub de reserva): se já há reel agendado
  // para o mesmo horário, não faz outro
  if (quando) {
    const { agendamentoPost } = await import("./post-reel.mjs");
    for (const p of posted.filter((x) => x[c.post]).slice(0, 12)) {
      const ag = await agendamentoPost(p[c.post]);
      if (ag?.para && Math.abs(ag.para - quando) < 10 * 60e3 && ag.situacao !== "FAILED") {
        console.log(`Vaga ${VAGA} já tem reel agendado (${p.title.slice(0, 60)}). Nada a fazer.`);
        return;
      }
    }
  }

  if (fracas.length && (await cabe("servico"))) {
    const a = fracas[0];
    try {
      console.log(`\n▶ Story (serviço): ${a.title}`);
      await gerarEPostar(a.id, { status: true, marca, formato: "cartao", quando, soStory: true });
      await contar("servico");
    } catch (e) {
      console.error(`✖ story: ${e.message}`);
      await setReelStatus(a.id, "erro", {}, marca).catch(() => {});
    }
  }
  if (!fortes.length) {
    console.log("Só havia notícia de serviço: nenhum reel nesta vaga.");
    return;
  }

  // tenta a melhor; se a geração falhar, a segunda
  for (const a of fortes.slice(0, 2)) {
    try {
      console.log(`\n▶ Reel: ${a.title}`);
      let feito;
      if (moqueca) {
        await setReelStatus(a.id, "gerando", {}, marca);
        const video = FORMATO === "narrado" ? await videoNarradoMoqueca(a.id) : undefined;
        feito = await gerarEPostar(a.id, { marca, formato: "cartao", video, quando });
        await (await import("./narrado-moqueca.mjs")).guardarVideo(feito.postId, feito.video);
      } else if (marca.id === "vargem") {
        // Vargem Alta Agora: só narrado; sem vídeo (foto ou voz falhou), tenta a próxima notícia
        await setReelStatus(a.id, "gerando", {}, marca);
        const video = await videoNarradoMoqueca(a.id);
        if (!video) throw new Error("reel narrado não saiu");
        feito = await gerarEPostar(a.id, { marca, formato: "cartao", video, quando });
      } else feito = await gerarEPostar(a.id, { status: true, marca, formato: FORMATO === "cartao" ? "cartao" : "narrado", quando });
      // notícia de impacto também vai para o story de quem segue (até 2 por dia)
      const destaque = r.urgentes.has(a.id) || ehUrgente(a) || (a.relevance ?? 0) >= 9;
      if (destaque && (await cabe("destaque"))) if (await publicarStory({ marca, video: feito.video, quando })) await contar("destaque");
      return;
    } catch (e) {
      console.error(`✖ ${e.message}`);
      await setReelStatus(a.id, "erro", {}, marca).catch(() => {});
    }
  }
  process.exit(1);
}

main()
  .then(async () => {
    // moqueca, última vaga do dia: resumo e mais vistos no story (mesmo se a vaga não teve reel)
    if (moqueca && VAGA === Object.keys(VAGAS_NOTICIA).at(-1) && !URGENTE) await storiesDaNoite();
  })
  .catch((e) => {
  console.error("✖", e.message);
  process.exit(1);
});
