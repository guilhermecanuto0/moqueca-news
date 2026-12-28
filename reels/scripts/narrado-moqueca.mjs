// Reel NARRADO do moqueca.news (@moqueca.es): notícia (roteiro da IA), curiosidade capixaba (roteiro checado à mão,
// em pautas/moqueca.json) e o resumo do dia (story). Mesma máquina do Correio, com o visual e a voz do moqueca.
// Uso:
//   node scripts/narrado-moqueca.mjs noticia <id-ou-slug> [--no-render]
//   node scripts/narrado-moqueca.mjs pauta [id-da-pauta] [--no-render]
//   node scripts/narrado-moqueca.mjs resumo [--no-render]
import "./env.mjs";
import { cp, mkdir, readFile, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { getArticle, CATEGORIES } from "./make-reel.mjs";
import { MARCAS, garantirHashtags } from "./marcas.mjs";
import { ehCrime } from "./regras.mjs";
import { narrar } from "./voz.mjs";
import { roteiroNarrado, manchete } from "./roteiro-narrado.mjs";
import { buildNarradaMoqueca } from "./composicao-narrada-moqueca.mjs";
import { inspecionarVideo } from "./banca.mjs";
import { dia } from "./agenda.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marca = MARCAS.moqueca;
// mesma identificação do cartão (make-reel.mjs): a Folha Vitória recusava (403) a anterior no GitHub Actions
const UA = { "User-Agent": "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0)" };
// voz feminina: diferente da do Correio, para os dois perfis não soarem iguais
const VOZ = process.env.MOQUECA_VOZ || "pt-BR-FranciscaNeural";
// mais rápida que a do Correio: o reel de notícia tem de caber em 15–22 s (tempo médio medido: 3 s)
const VELOCIDADE = process.env.MOQUECA_VOZ_VELOCIDADE || "+18%";
/** Pedido falado para seguir: desligado por padrão (a tela final já mostra "Siga @moqueca.es" e o reel fica mais curto) */
export const SEGUIR = "Segue o Moqueca pra saber antes de todo mundo o que acontece no Espírito Santo.";

export const acervo = () => readFile(path.join(REELS, "acervo", "acervo-moqueca.json"), "utf8").then(JSON.parse);
export const pautas = () => readFile(path.join(REELS, "pautas", "moqueca.json"), "utf8").then(JSON.parse);

const SYSTEM = `Você é a locutora do moqueca.news (@moqueca.es), perfil de notícias do Espírito Santo no Instagram.
Escreva a narração de um reel CURTO, de 15 a 22 segundos, sobre a notícia abaixo, em 3 blocos.
Regras:
- "titulo" é o GANCHO que aparece em caixa alta no topo do vídeo e na capa: 3 a 6 palavras, o fato mais forte, concreto
  (ex.: "Terceira Ponte fecha domingo", "Tubarão na Praia da Costa", "Robalo de 1,18 metro em Guarapari"). Sem ponto final, sem pergunta.
- Use APENAS fatos do texto. Não invente números, nomes, datas nem declarações.
- O 1º bloco COMEÇA com uma frase de no máximo 8 palavras, terminada em ponto, com o número ou o nome mais concreto do texto,
  dita para a pessoa parar de rolar a tela (ex.: "Um robalo de 1,18 metro.", "A Terceira Ponte fecha no domingo.").
  Sem "Você sabia", sem pergunta, sem exagero que o texto não sustente. Depois, no mesmo bloco, uma frase com o essencial.
- Diga onde foi (cidade ou bairro do ES) logo no 1º ou no 2º bloco. Se a notícia for nacional, diga o que muda para quem mora no ES, se o texto disser.
- O 2º bloco traz o contexto essencial; o 3º, o que acontece agora. Não repita informação. Nada de "fique ligado" ou enrolação.
- Frases faladas, curtas, em português do Brasil, tom de quem conta a novidade para um amigo capixaba: direto, próximo, sem gíria forçada.
- Cite a fonte uma vez ("segundo a PM", "segundo A Gazeta").
- Em crimes, preserve a presunção de inocência ("suspeito", "investigado"). Sem detalhes de violência.
- O último bloco pede para mandar o vídeo a alguém, ligado ao assunto, numa frase curta (ex.: "Manda pra quem pega a Terceira Ponte todo dia.").
  Não peça para seguir o perfil: isso entra sozinho no fim.
- Quadro de dados ("dado"): preencha no 2º bloco quando o texto tiver números (valores, porcentagens, datas, prazos, quantidades)
  ou uma lista curta. Copie o número exatamente como está no texto. Nunca invente.`;
const BLOCOS = "Exatamente 3 blocos de narração, na ordem. Total de 40 a 55 palavras.";

// ---- pautas já postadas: arquivo privado no Supabase Storage (bucket "moqueca") ----
const sb = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
export const BUCKET = "moqueca";
const ESTADO = "pautas-postadas.json";

async function garantirBucket() {
  const s = sb().storage;
  const { error } = await s.getBucket(BUCKET);
  if (error) await s.createBucket(BUCKET, { public: false });
}

export async function pautasPostadas() {
  const { data, error } = await sb().storage.from(BUCKET).download(ESTADO);
  if (error) return {};
  return JSON.parse(await data.text());
}

export async function marcarPautaPostada(id, postId, quando = new Date(), vaga = null) {
  const atual = await pautasPostadas();
  atual[id] = { postado_em: quando.toISOString(), post: postId, ...(vaga && { vaga }) };
  await salvarPostadas(atual);
}

async function salvarPostadas(atual) {
  await garantirBucket();
  const { error } = await sb().storage.from(BUCKET).upload(ESTADO, Buffer.from(JSON.stringify(atual, null, 1)), {
    contentType: "application/json",
    upsert: true,
  });
  if (error) console.warn("  (não salvou o estado das pautas:", error.message + ")");
}

/** Devolve à fila as pautas que o Instagram recusou (7 dias) e diz quais vagas de hoje já têm curiosidade */
export async function conferirPautas(situacao, { gravar = true } = {}) {
  const feitas = await pautasPostadas();
  let mudou = false;
  for (const [id, p] of Object.entries(feitas)) {
    if (!p.post || Date.now() - new Date(p.postado_em) > 7 * 864e5) continue;
    if ((await situacao(p.post)) !== "FAILED") continue;
    console.log(`Pauta "${id}" falhou no Instagram: volta para a fila.`);
    delete feitas[id];
    mudou = true;
  }
  if (mudou && gravar) await salvarPostadas(feitas);
  return { vagasFeitas: Object.values(feitas).filter((p) => p.vaga && dia(new Date(p.postado_em)) === dia()).map((p) => p.vaga) };
}

/** Próxima pauta: a marcada para hoje primeiro; com data futura espera; sem data sai na ordem do arquivo */
export async function proximaPauta(fora = []) {
  const [lista, feitas] = await Promise.all([pautas(), pautasPostadas()]);
  const livres = lista.filter((p) => !feitas[p.id] && !fora.includes(p.id));
  return livres.find((p) => p.data === dia()) ?? livres.find((p) => !p.data || p.data < dia()) ?? null;
}

/** O moqueca não tem vídeos adiantados: a curiosidade é gerada na própria execução */
export const baixarPronto = async () => null;

/** Arquivo menor (uns 3x): envio mais seguro, e o Instagram recomprime de qualquer jeito */
export function comprimir(video) {
  const leve = video.replace(/\.mp4$/, "-leve.mp4");
  const r = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-i", video, "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "5M", "-bufsize", "10M",
    "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", leve,
  ]);
  return r.status === 0 ? leve : video;
}

// ---- vídeos postados: guardados 3 dias para o story dos "mais vistos" ----
export async function guardarVideo(postId, video) {
  try {
    await garantirBucket();
    const { error } = await sb().storage.from(BUCKET).upload(`videos/${postId}.mp4`, await readFile(video), { contentType: "video/mp4", upsert: true });
    if (error) throw error;
    const { data } = await sb().storage.from(BUCKET).list("videos", { limit: 200 });
    const velhos = (data ?? []).filter((f) => Date.now() - new Date(f.created_at) > 3 * 864e5).map((f) => `videos/${f.name}`);
    if (velhos.length) await sb().storage.from(BUCKET).remove(velhos);
  } catch (e) {
    console.warn(`  (não guardou o vídeo para o story: ${String(e.message ?? e).slice(0, 120)})`);
  }
}

export async function baixarVideo(postId) {
  const { data } = await sb().storage.from(BUCKET).download(`videos/${postId}.mp4`);
  if (!data) return null;
  const out = path.join(REELS, marca.pastaSaida, `repost-${postId}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, Buffer.from(await data.arrayBuffer()));
  return out;
}

// ---- imagens ----
async function baixarFoto(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} ao baixar ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Três recortes verticais 1080×1920 da mesma foto, para o vídeo cortar entre eles a cada ~2 s:
 * 0 = o ponto de interesse (atenção), 1 = outra região da foto (deslocado), 2 = detalhe (zoom 1,4× no ponto de interesse).
 */
async function recortes(entrada, base) {
  const src = await sharp(entrada).rotate().toBuffer();
  const { width: w, height: h } = await sharp(src).metadata();
  const saidas = [`${base}-a.jpg`, `${base}-b.jpg`, `${base}-c.jpg`];
  const jpg = (s) => s.jpeg({ quality: 86 });
  await jpg(sharp(src).resize(1080, 1920, { fit: "cover", position: sharp.strategy.attention })).toFile(saidas[0]);
  // deslocado: a foto na altura da tela, janela de 1080 px na ponta oposta ao centro
  const largura = Math.max(1080, Math.round((w * 1920) / h));
  const alta = await sharp(src).resize(largura, 1920, { fit: "fill" }).toBuffer();
  const sobra = largura - 1080;
  const x = sobra < 120 ? Math.round(sobra / 2) : Math.round(sobra * 0.12);
  await jpg(sharp(alta).extract({ left: x, top: 0, width: 1080, height: 1920 })).toFile(saidas[1]);
  // detalhe
  const grande = await sharp(src).resize(1512, 2688, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  await jpg(sharp(grande).extract({ left: 216, top: 300, width: 1080, height: 1920 })).toFile(saidas[2]);
  return saidas;
}

const chaveImagem = (im) => im.url ?? im.arquivo;

/** Foto do acervo para quando a da notícia não baixa: a da cidade, se houver; senão um cartão-postal de Vitória */
const ILUSTRATIVAS = { vitoria: "vitoria-panorama", "vila velha": "vila-velha-praia", guarapari: "guarapari", "domingos martins": "pedra-azul", "santa teresa": "santa-teresa", "santa maria de jetiba": "jetiba", linhares: "regencia", "conceicao da barra": "itaunas", anchieta: "igreja-anchieta" };
async function fotoIlustrativa(lugar = "") {
  const chave = lugar.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const fotos = await acervo();
  return fotos.find((f) => f.id === ILUSTRATIVAS[chave]) ?? fotos.find((f) => f.id === "terceira-ponte");
}
const creditoAcervo = (f) => `Foto: ${f.autor} (${f.licenca.replace(/^Public domain$/i, "domínio público")})`;

function trilha(build, total) {
  const loop = path.join(build, "assets", "music", "plantao.wav");
  if (!existsSync(loop)) return false;
  const r = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-stream_loop", "-1", "-i", loop, "-t", String(total),
    "-af", `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 2.5)}:d=2.5`,
    path.join(build, "assets", "music.wav"),
  ]);
  return r.status === 0;
}

/**
 * Monta e renderiza um reel narrado do moqueca. Com seguir=true, o bloco falado "Segue o Moqueca…" entra no fim.
 * @param {{ chave:string, titulo:string, editoria:string, lugar:string, fontes:string, pergunta:string,
 *           blocos:{fala:string, dado?:object, imagem:{url?:string, arquivo?:string, credito:string}}[] }} r
 */
async function renderizar(r, { render = true, seguir = false } = {}) {
  const build = path.join(REELS, "build", `moqueca-narrado-${r.chave}`);
  await rm(build, { recursive: true, force: true });
  await mkdir(build, { recursive: true });
  await cp(path.join(REELS, "template", "assets"), path.join(build, "assets"), { recursive: true });
  await rm(path.join(build, "assets", "fonts-correio"), { recursive: true, force: true });

  const blocosIn = seguir ? [...r.blocos, { fala: SEGUIR, imagem: r.blocos[r.blocos.length - 1].imagem }] : r.blocos;
  const arquivos = new Map();
  for (const b of blocosIn) {
    const chave = chaveImagem(b.imagem);
    if (arquivos.has(chave)) continue;
    const n = arquivos.size;
    let entrada = b.imagem.arquivo;
    if (!entrada) {
      try {
        entrada = await baixarFoto(b.imagem.url);
      } catch (e) {
        // caso policial nunca sai com foto ilustrativa (praia ensolarada num assassinato: o reel foi apagado em 10/12)
        if (r.policial) throw new Error(`foto da notícia recusada (${e.message}) em caso policial: sem imagem ilustrativa`);
        // o site da fonte recusou a foto: usa uma foto do acervo como imagem ilustrativa (com o crédito certo)
        const f = await fotoIlustrativa(r.lugar);
        console.log(`  (foto da notícia indisponível: ${e.message}; usando ilustrativa ${f.id})`);
        entrada = path.join(REELS, f.arquivo);
        for (const x of blocosIn) if (chaveImagem(x.imagem) === chave) x.imagem = { ...x.imagem, credito: `Imagem ilustrativa · ${creditoAcervo(f)}` };
      }
    }
    const feitos = await recortes(entrada, path.join(build, "assets", `img${n}`));
    arquivos.set(chave, feitos.map((f) => `assets/${path.basename(f)}`));
  }

  console.log("  narração…");
  const voz = await narrar(blocosIn.map((b) => b.fala), path.join(build, "assets"), VOZ, VELOCIDADE);
  const blocos = blocosIn.map((b, i) => ({
    ...voz.blocos[i],
    imagens: arquivos.get(chaveImagem(b.imagem)),
    credito: b.imagem.credito,
    dado: b.dado ?? null,
  }));
  const base = { gancho: r.gancho ?? r.titulo, editoria: r.editoria, lugar: r.lugar, blocos, pergunta: r.pergunta, fontes: r.fontes, duracaoVoz: voz.duracao };
  const { duration } = buildNarradaMoqueca(base);
  const music = trilha(build, duration);
  await rm(path.join(build, "assets", "music"), { recursive: true, force: true });
  await rm(path.join(build, "assets", "voz"), { recursive: true, force: true });
  const { html } = buildNarradaMoqueca({ ...base, music });
  await writeFile(path.join(build, "index.html"), html);
  await writeFile(path.join(build, "roteiro.json"), JSON.stringify(r, null, 2));
  console.log(`  composição: ${build} (${duration}s)`);
  if (!render) return { build };

  const out = path.join(REELS, marca.pastaSaida, `moqueca-narrado-${r.chave}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  const bin = path.join(REELS, "node_modules", ".bin", "hyperframes");
  const res = spawnSync(bin, ["render", build, "-o", out, "--quality", "delivery", "--quiet"], { stdio: "inherit" });
  if (res.status !== 0 || !existsSync(out)) throw new Error("Falha ao renderizar o reel narrado");
  inspecionarVideo(out);
  console.log(`✔ reel narrado: ${out}`);
  return { out, build };
}

const lugarDe = (a) => a.city || (a.category === "brasil" ? "Brasil" : "Espírito Santo");

/** Reel narrado de uma notícia do banco */
export async function narradoNoticia(idOrSlug, opts) {
  const a = await getArticle(idOrSlug);
  if (!a.image_url) throw new Error("Notícia sem foto");
  console.log(`▶ narrado (notícia): ${a.title}`);
  const roteiro = await roteiroNarrado(a, {
    system: SYSTEM,
    blocos: BLOCOS,
    maxBlocos: 3,
    compartilhar: "Manda esse vídeo pra quem precisa saber disso.",
  });
  console.log("  roteiro:", JSON.stringify(roteiro, null, 1));
  const imagem = { url: a.image_url, credito: a.image_credit || (a.source_name ? `Foto: ${a.source_name}` : "") };
  const feito = await renderizar(
    {
      chave: a.slug.slice(0, 60),
      policial: ehCrime(a),
      titulo: roteiro.titulo,
      editoria: marca.editoria(a, CATEGORIES).name,
      lugar: lugarDe(a),
      fontes: a.source_name ?? "",
      pergunta: roteiro.pergunta,
      blocos: roteiro.blocos.map((b) => ({ ...b, imagem })),
    },
    opts,
  );
  return { ...feito, article: a, roteiro };
}

/** Reel narrado de uma curiosidade capixaba (roteiro escrito e checado à mão) */
export async function narradoPauta(pauta, opts) {
  console.log(`▶ narrado (curiosidade): ${pauta.titulo}`);
  const fotos = new Map((await acervo()).map((f) => [f.id, f]));
  const blocos = pauta.blocos.map((b) => {
    if (typeof b.imagem === "object") return { fala: b.fala, dado: b.dado ?? null, imagem: b.imagem };
    const f = fotos.get(b.imagem);
    if (!f) throw new Error(`Imagem "${b.imagem}" não está no acervo do moqueca`);
    return { fala: b.fala, dado: b.dado ?? null, imagem: { arquivo: path.join(REELS, f.arquivo), credito: creditoAcervo(f) } };
  });
  const feito = await renderizar(
    { chave: pauta.id, titulo: pauta.titulo, gancho: pauta.gancho, editoria: pauta.editoria, lugar: pauta.lugar ?? "Espírito Santo", fontes: pauta.fontes, pergunta: pauta.pergunta, blocos },
    opts,
  );
  return { ...feito, pauta, legenda: legendaPauta(pauta) };
}

/** Legenda da curiosidade: lugar e palavras-chave na frente (busca do Instagram), pedido de compartilhar e de seguir */
export function legendaPauta(pauta) {
  const lugar = pauta.lugar && pauta.lugar !== "Espírito Santo" ? `${pauta.lugar} (ES)` : "Espírito Santo";
  return [
    `📍 ${lugar} | ${pauta.titulo}`,
    "",
    pauta.blocos[0].fala,
    "",
    `${pauta.pergunta} Comenta aqui 👇`,
    "📲 Manda pra alguém que não sabia disso.",
    "👉 Siga @moqueca.es: o ES que você não conhecia, todo dia.",
    "",
    `Fontes: ${pauta.fontes}. Fotos creditadas no vídeo.`,
    "",
    garantirHashtags(pauta.hashtags.map((h) => `#${h}`).join(" "), marca),
  ].join("\n");
}

/**
 * Resumo do dia (vai para o story): as notícias mais fortes do ES publicadas hoje, uma frase cada.
 * Sem IA: usa as manchetes do próprio site.
 */
export async function narradoResumo(opts) {
  const desde = new Date(Date.now() - 16 * 3600e3).toISOString();
  const { data, error } = await sb()
    .from("articles")
    .select("id,title,subtitle,category,city,relevance,image_url,image_credit,source_name,published_at")
    .eq("status", "published")
    .not("image_url", "is", null)
    .neq("category", "brasil")
    .gte("published_at", desde)
    .order("relevance", { ascending: false, nullsFirst: false })
    .limit(12);
  if (error) throw error;
  const escolhidas = [];
  for (const a of data) {
    const r = new Set(a.title.toLowerCase().match(/[a-zà-ú0-9]{5,}/g) ?? []);
    if (escolhidas.some((b) => (b.title.toLowerCase().match(/[a-zà-ú0-9]{5,}/g) ?? []).filter((w) => r.has(w)).length >= 3)) continue;
    escolhidas.push(a);
    if (escolhidas.length === 4) break;
  }
  if (escolhidas.length < 3) throw new Error("Poucas notícias do ES hoje para o resumo");
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long" }).format(new Date());
  const ordinais = ["Primeiro", "Depois", "Também", "E mais"];
  const blocos = escolhidas.map((a, i) => ({
    fala: `${i === 0 ? "O resumo do dia no Espírito Santo. " : ""}${ordinais[i]}: ${manchete(a.title, 90)}${a.city ? `, em ${a.city}` : ""}.`,
    imagem: { url: a.image_url, credito: a.image_credit || (a.source_name ? `Foto: ${a.source_name}` : "") },
  }));
  blocos.push({ fala: "Tudo isso e muito mais no Moqueca.", imagem: blocos[0].imagem });
  return renderizar(
    { chave: `resumo-${dia()}`, titulo: `O que rolou no ES, ${hoje}`, editoria: "Resumo do dia", lugar: "Espírito Santo", fontes: "", pergunta: "Qual dessas mais te surpreendeu?", blocos },
    opts,
  );
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [tipo, alvo] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const render = !process.argv.includes("--no-render");
  const run = async () => {
    if (tipo === "noticia" && alvo) return narradoNoticia(alvo, { render });
    if (tipo === "resumo") return narradoResumo({ render });
    if (tipo === "pauta") {
      const p = alvo ? (await pautas()).find((x) => x.id === alvo) : await proximaPauta();
      if (!p) throw new Error(alvo ? `Pauta não encontrada: ${alvo}` : "Fila de curiosidades vazia");
      return narradoPauta(p, { render });
    }
    throw new Error("Uso: node scripts/narrado-moqueca.mjs noticia <id-ou-slug> | pauta [id] | resumo");
  };
  run().catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
