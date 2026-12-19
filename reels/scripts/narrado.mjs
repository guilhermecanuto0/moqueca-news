// Reel NARRADO do Correio do Itabira: notícia (roteiro da IA) ou pauta de curiosidade (roteiro checado à mão).
// Uso:
//   node scripts/narrado.mjs noticia <id-ou-slug>     gera o vídeo de uma notícia
//   node scripts/narrado.mjs pauta [id-da-pauta]       gera a próxima pauta da fila (ou a indicada)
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
import { revisar, inspecionarVideo } from "./banca.mjs";
import { narrar } from "./voz.mjs";
import { roteiroNarrado } from "./roteiro-narrado.mjs";
import { buildNarrada } from "./composicao-narrada.mjs";
import { dia } from "./agenda.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marca = MARCAS.correio;
const UA = { "User-Agent": "CorreioDoItabiraBot/1.0 (reels de Cachoeiro; Instagram @correiodoitabira)" };

export const acervo = () => readFile(path.join(REELS, "acervo", "acervo.json"), "utf8").then(JSON.parse);
// Fila de curiosidades (dez/2026): personagem, mistério e coisa estranha da região rendem mais que patrimônio e
// história institucional (dançarina com cobras 1,7 mil e ema gigante 515 contra ~190). Novas pautas: gente primeiro.
export const pautas = () => readFile(path.join(REELS, "pautas", "correio.json"), "utf8").then(JSON.parse);

// ---- pautas já postadas: guardadas num arquivo privado do Supabase Storage ----
const sb = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const BUCKET = "correio";
const ESTADO = "pautas-postadas.json";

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
  const s = sb().storage;
  const { error: e } = await s.getBucket(BUCKET);
  if (e) await s.createBucket(BUCKET, { public: false });
  const { error } = await s.from(BUCKET).upload(ESTADO, Buffer.from(JSON.stringify(atual, null, 1)), {
    contentType: "application/json",
    upsert: true,
  });
  if (error) console.warn("  (não salvou o estado das pautas:", error.message + ")");
}

const hoje = () => dia();

/**
 * Devolve à fila as pautas que o Instagram recusou (últimos 7 dias) e devolve as vagas de
 * hoje ("12:15", "19:00") que já têm curiosidade no ar ou agendada. situacao: função que recebe o id do post e devolve o deliveryStatus.
 */
export async function conferirPautas(situacao, { gravar = true } = {}) {
  const feitas = await pautasPostadas();
  let mudou = false;
  for (const [id, p] of Object.entries(feitas)) {
    if (!/^\d+$/.test(p.post) || Date.now() - new Date(p.postado_em) > 7 * 864e5) continue;
    if ((await situacao(p.post)) !== "FAILED") continue;
    console.log(`Pauta "${id}" falhou no Instagram: volta para a fila.`);
    delete feitas[id];
    mudou = true;
  }
  if (mudou && gravar) await salvarPostadas(feitas);
  return { vagasFeitas: Object.values(feitas).filter((p) => p.vaga && dia(new Date(p.postado_em)) === hoje()).map((p) => p.vaga) };
}

/**
 * Próxima pauta: a marcada para hoje ("data") tem prioridade; as com data futura esperam o dia;
 * as sem data saem na ordem do arquivo. Pauta com data que já passou e não saiu, sai na primeira vaga.
 */
export async function proximaPauta(fora = []) {
  const [lista, feitas] = await Promise.all([pautas(), pautasPostadas()]);
  const livres = lista.filter((p) => !feitas[p.id] && !fora.includes(p.id));
  return livres.find((p) => p.data === hoje()) ?? livres.find((p) => !p.data || p.data < hoje()) ?? null;
}

// ---- vídeos adiantados: feitos no computador (preparar-curiosidades.mjs), só falta postar ----
export const caminhoPronto = (id, d) => `prontos/${d}/${id}.mp4`;

/** Vídeo já pronto com a data de hoje no cabeçalho (null = precisa gerar aqui) */
export async function baixarPronto(pauta) {
  const { data } = await sb().storage.from(BUCKET).download(caminhoPronto(pauta.id, hoje()));
  if (!data) return null;
  const out = path.join(REELS, marca.pastaSaida, `narrado-${pauta.id}-leve.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, Buffer.from(await data.arrayBuffer()));
  return out;
}

/** Arquivo menor (uns 3x): envio mais seguro, e o Instagram recomprime de qualquer jeito */
export function comprimir(video) {
  const leve = video.replace(/\.mp4$/, "-leve.mp4");
  const r = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-i", video, "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "5M", "-bufsize", "10M",
    "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", leve,
  ]);
  return r.status === 0 ? leve : video;
}

// ---- imagens ----
async function baixarFoto(url, destino) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} ao baixar ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await sharp(buf).rotate().resize(1200, 820, { fit: "cover" }).jpeg({ quality: 88 }).toFile(destino);
}

/** Foto em pé (1080x1920) para a abertura, recortada onde está o assunto */
async function fotoEmPe(origem, destino) {
  const buf = origem.url
    ? Buffer.from(await (await fetch(origem.url, { headers: UA, signal: AbortSignal.timeout(30000) })).arrayBuffer())
    : await readFile(origem.arquivo);
  await sharp(buf).rotate().resize(1080, 1920, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 90 }).toFile(destino);
}

/** Trecho de vídeo já cortado (896x616, sem som), guardado no Storage privado */
async function baixarClipe(caminho, destino) {
  let erro;
  for (let i = 0; i < 3; i++) {
    const { data, error } = await sb().storage.from(BUCKET).download(caminho);
    if (data) return writeFile(destino, Buffer.from(await data.arrayBuffer()));
    erro = error;
    await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
  }
  throw new Error(`Não baixou o trecho ${caminho}: ${erro?.message}`);
}

const chaveImagem = (im) => im.clipe ?? im.url ?? im.arquivo;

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
 * Monta e renderiza um reel narrado.
 * @param {{ chave:string, titulo:string, editoria:string, lugar:string, fontes:string, pergunta:string,
 *           blocos:{fala:string, dado?:object, imagem:{clipe?:string, url?:string, arquivo?:string, credito:string}}[] }} r
 */
async function renderizar(r, { render = true } = {}) {
  const build = path.join(REELS, "build", `narrado-${r.chave}`);
  await rm(build, { recursive: true, force: true });
  await mkdir(build, { recursive: true });
  await cp(path.join(REELS, "template", "assets"), path.join(build, "assets"), { recursive: true });

  // fotos (uma por endereço, reaproveitadas entre blocos)
  const arquivos = new Map();
  for (const b of r.blocos) {
    const chave = chaveImagem(b.imagem);
    if (arquivos.has(chave)) continue;
    const nome = `img${arquivos.size}${/\.mp4$/i.test(chave) ? ".mp4" : ".jpg"}`;
    const destino = path.join(build, "assets", nome);
    if (b.imagem.clipe) await baixarClipe(b.imagem.clipe, destino);
    else if (b.imagem.arquivo) await cp(b.imagem.arquivo, destino);
    else await baixarFoto(b.imagem.url, destino);
    arquivos.set(chave, `assets/${nome}`);
  }

  // abertura em tela cheia: trecho em pé próprio (curiosidades) ou a foto do 1º bloco recortada em pé
  let abertura = null;
  try {
    const a0 = r.abertura ?? r.blocos[0].imagem;
    if (r.abertura?.clipe) {
      await baixarClipe(r.abertura.clipe, path.join(build, "assets", "abertura.mp4"));
      abertura = "assets/abertura.mp4";
    } else if (!a0.clipe) {
      await fotoEmPe(a0, path.join(build, "assets", "abertura.jpg"));
      abertura = "assets/abertura.jpg";
    }
  } catch (e) {
    console.warn(`  (abertura em pé falhou: ${e.message}; usa a imagem do 1º bloco)`);
  }

  console.log("  narração…");
  const voz = await narrar(
    r.blocos.map((b) => b.fala),
    path.join(build, "assets"),
  );
  const blocos = r.blocos.map((b, i) => ({
    ...voz.blocos[i],
    imagem: arquivos.get(chaveImagem(b.imagem)),
    credito: b.imagem.credito,
    dado: b.dado ?? null,
  }));
  const base = { titulo: r.titulo, editoria: r.editoria, lugar: r.lugar, blocos, pergunta: r.pergunta, fontes: r.fontes, duracaoVoz: voz.duracao, data: r.data, abertura };
  const { duration } = buildNarrada(base);
  const music = trilha(build, duration);
  await rm(path.join(build, "assets", "music"), { recursive: true, force: true });
  await rm(path.join(build, "assets", "voz"), { recursive: true, force: true });
  const { html } = buildNarrada({ ...base, music });
  await writeFile(path.join(build, "index.html"), html);
  await writeFile(path.join(build, "roteiro.json"), JSON.stringify(r, null, 2));
  console.log(`  composição: ${build} (${duration}s)`);
  if (!render) return { build };

  const out = path.join(REELS, marca.pastaSaida, `narrado-${r.chave}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  const bin = path.join(REELS, "node_modules", ".bin", "hyperframes");
  const res = spawnSync(bin, ["render", build, "-o", out, "--quality", "delivery", "--quiet"], { stdio: "inherit" });
  if (res.status !== 0 || !existsSync(out)) throw new Error("Falha ao renderizar o reel narrado");
  console.log(`✔ reel narrado: ${out}`);
  return { out, build };
}

const lugarDe = (city) => (city && !/cachoeiro/i.test(city) ? `${city} · Sul do ES` : "Cachoeiro de Itapemirim");

/** Reel narrado de uma notícia do banco */
export async function narradoNoticia(idOrSlug, opts) {
  const a = await getArticle(idOrSlug);
  console.log(`▶ narrado (notícia): ${a.title}`);
  const bruto = await roteiroNarrado(a);
  console.log("  roteiro:", JSON.stringify(bruto, null, 1));
  // nada vai ao ar sem o OK da banca de revisão
  const roteiro = await revisar("narrado", bruto, a);
  if (roteiro !== bruto) console.log("  roteiro aprovado:", JSON.stringify(roteiro, null, 1));
  let imagem;
  if (a.image_url) imagem = { url: a.image_url, credito: a.source_name ? `Foto: ${a.source_name}` : "" };
  else {
    const f = (await acervo()).find((x) => x.id === "cidade-panorama");
    imagem = { arquivo: path.join(REELS, f.arquivo), credito: creditoAcervo(f) };
  }
  const feito = await renderizar(
    {
      chave: a.slug,
      titulo: roteiro.titulo,
      editoria: marca.editoria(a, CATEGORIES).name,
      lugar: lugarDe(a.city),
      fontes: a.source_name ?? "",
      pergunta: roteiro.pergunta,
      blocos: roteiro.blocos.map((b) => ({ ...b, imagem })),
    },
    opts,
  );
  if (feito.out) inspecionarVideo(feito.out);
  return { ...feito, article: a, roteiro };
}

/** Reel narrado de uma pauta de curiosidade (roteiro escrito e checado à mão) */
export async function narradoPauta(pauta, opts) {
  console.log(`▶ narrado (pauta): ${pauta.titulo}`);
  const fotos = new Map((await acervo()).map((f) => [f.id, f]));
  const blocos = pauta.blocos.map((b) => {
    // de fora do acervo, já com crédito: { clipe (vídeo no Storage) | arquivo | url, credito }
    if (typeof b.imagem === "object") return { fala: b.fala, dado: b.dado ?? null, imagem: b.imagem };
    const f = fotos.get(b.imagem);
    if (!f) throw new Error(`Imagem "${b.imagem}" não está no acervo`);
    return { fala: b.fala, dado: b.dado ?? null, imagem: { arquivo: path.join(REELS, f.arquivo), credito: creditoAcervo(f) } };
  });
  const feito = await renderizar(
    { chave: pauta.id, titulo: pauta.titulo, editoria: pauta.editoria, lugar: pauta.lugar ?? "Cachoeiro de Itapemirim", fontes: pauta.fontes, pergunta: pauta.pergunta, blocos, data: opts?.data, abertura: pauta.abertura ?? null },
    opts,
  );
  if (feito.out) inspecionarVideo(feito.out);
  return { ...feito, pauta, legenda: legendaPauta(pauta) };
}

export function legendaPauta(pauta) {
  return [
    pauta.titulo.toUpperCase(),
    "",
    pauta.blocos[0].fala,
    "",
    `${pauta.pergunta} Comenta aqui.`,
    "📲 Manda pra alguém de Cachoeiro que não sabia disso.",
    "👉 Siga @correiodoitabira e saiba o que acontece em Cachoeiro e no Sul do ES.",
    "",
    "Fontes e imagens creditadas no vídeo.",
    "",
    garantirHashtags(pauta.hashtags.map((h) => `#${h}`).join(" "), marca),
  ].join("\n");
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [tipo, alvo] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const render = !process.argv.includes("--no-render");
  const run = async () => {
    if (tipo === "noticia" && alvo) return narradoNoticia(alvo, { render });
    if (tipo === "pauta") {
      const p = alvo ? (await pautas()).find((x) => x.id === alvo) : await proximaPauta();
      if (!p) throw new Error(alvo ? `Pauta não encontrada: ${alvo}` : "Fila de pautas vazia");
      return narradoPauta(p, { render });
    }
    throw new Error("Uso: node scripts/narrado.mjs noticia <id-ou-slug> | pauta [id]");
  };
  run().catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
