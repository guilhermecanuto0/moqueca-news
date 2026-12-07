// Reel NARRADO do Vargem Alta Agora (@vargemaltaagora): notícia de Vargem Alta com roteiro da IA.
// Mesma máquina do moqueca (foto em tela cheia com cortes, gancho, legenda palavra por palavra), com o visual
// e a voz do Vargem Alta Agora. Ainda não tem curiosidades nem resumo do dia: só notícia.
// Uso:
//   node scripts/narrado-vargem.mjs noticia <id-ou-slug> [--no-render]
import "./env.mjs";
import { cp, mkdir, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import sharp from "sharp";
import { getArticle, CATEGORIES } from "./make-reel.mjs";
import { MARCAS } from "./marcas.mjs";
import { narrar } from "./voz.mjs";
import { roteiroNarrado } from "./roteiro-narrado.mjs";
import { buildNarradaVargem } from "./composicao-narrada-vargem.mjs";
import { inspecionarVideo } from "./banca.mjs";
export { comprimir } from "./narrado-moqueca.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marca = MARCAS.vargem;
const UA = { "User-Agent": "VargemAltaAgoraBot/1.0 (reels de notícias de Vargem Alta; Instagram @vargemaltaagora)" };
// voz própria: o Correio usa Antonio e o moqueca, Francisca
const VOZ = process.env.VARGEM_VOZ || "pt-BR-ThalitaMultilingualNeural";
const VELOCIDADE = process.env.VARGEM_VOZ_VELOCIDADE || "+12%";

const SYSTEM = `Você é a locutora do Vargem Alta Agora (@vargemaltaagora), perfil de notícias de Vargem Alta (ES) no Instagram.
Tom profissional e atual: claro, sóbrio, verbo no presente, como uma repórter local que conhece a cidade. Sem gíria e sem exagero.
Escreva a narração de um reel CURTO, de 15 a 22 segundos, sobre a notícia abaixo, em 3 blocos.
Regras:
- "titulo" é o GANCHO que aparece no topo do vídeo e na capa: 3 a 7 palavras, o fato mais forte e concreto
  (ex.: "Alerta de chuva forte até sexta", "PM apreende drogas na ES-164"). Sem ponto final, sem pergunta.
- Use APENAS fatos do texto. Não invente números, nomes, datas, bairros, distritos nem declarações.
- O 1º bloco COMEÇA com uma frase de no máximo 8 palavras, terminada em ponto, com o fato mais concreto do texto.
  Sem "Você sabia", sem pergunta. Depois, no mesmo bloco, uma frase com o essencial.
- Diga onde foi (Vargem Alta, o distrito, a localidade ou a rodovia, se o texto disser) no 1º ou no 2º bloco.
- O 2º bloco traz o contexto essencial; o 3º, o que acontece agora ou o que muda para quem mora na cidade. Não repita informação.
- Cite a fonte uma vez ("segundo a Polícia Militar", "segundo a prefeitura").
- Em crimes, preserve a presunção de inocência ("suspeito", "investigado"). Sem detalhes de violência. Nunca identifique vítima ou menor.
- O último bloco pede para mandar o vídeo a alguém, ligado ao assunto, numa frase curta (ex.: "Manda pra quem passa pela ES-164.").
  Não peça para seguir o perfil: isso entra sozinho no fim.
- Quadro de dados ("dado"): preencha no 2º bloco quando o texto tiver números (valores, datas, prazos, quantidades) ou uma lista curta.
  Copie o número exatamente como está no texto. Nunca invente.`;
const BLOCOS = "Exatamente 3 blocos de narração, na ordem. Total de 40 a 55 palavras.";

async function baixarFoto(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} ao baixar ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Sem a foto da notícia (o site recusou ou caiu): fundo ilustrativo da marca, serra em camadas de verde */
function fundoIlustrativo() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E5E55"/><stop offset="1" stop-color="#0F3B33"/></linearGradient></defs>
  <rect width="1080" height="1920" fill="url(#c)"/>
  <path d="M0 1180 L230 930 L380 1060 L600 800 L820 1030 L1080 860 L1080 1920 L0 1920Z" fill="#16514A"/>
  <path d="M0 1380 L300 1160 L540 1300 L800 1120 L1080 1300 L1080 1920 L0 1920Z" fill="#1C5F56"/>
  <path d="M0 1580 L260 1440 L520 1560 L780 1420 L1080 1560 L1080 1920 L0 1920Z" fill="#12463F"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

/** Três recortes verticais 1080×1920 da mesma foto: ponto de interesse, outra região e detalhe */
async function recortes(entrada, base) {
  const src = await sharp(entrada).rotate().toBuffer();
  const { width: w, height: h } = await sharp(src).metadata();
  const saidas = [`${base}-a.jpg`, `${base}-b.jpg`, `${base}-c.jpg`];
  const jpg = (s) => s.jpeg({ quality: 86 });
  await jpg(sharp(src).resize(1080, 1920, { fit: "cover", position: sharp.strategy.attention })).toFile(saidas[0]);
  const largura = Math.max(1080, Math.round((w * 1920) / h));
  const alta = await sharp(src).resize(largura, 1920, { fit: "fill" }).toBuffer();
  const sobra = largura - 1080;
  const x = sobra < 120 ? Math.round(sobra / 2) : Math.round(sobra * 0.12);
  await jpg(sharp(alta).extract({ left: x, top: 0, width: 1080, height: 1920 })).toFile(saidas[1]);
  const grande = await sharp(src).resize(1512, 2688, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  await jpg(sharp(grande).extract({ left: 216, top: 300, width: 1080, height: 1920 })).toFile(saidas[2]);
  return saidas;
}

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

/** Monta e renderiza o reel. Sem a foto da notícia, usa o fundo ilustrativo da marca (ainda não há acervo de Vargem Alta). */
async function renderizar(r, { render = true } = {}) {
  const build = path.join(REELS, "build", `vargem-narrado-${r.chave}`);
  await rm(build, { recursive: true, force: true });
  await mkdir(build, { recursive: true });
  await cp(path.join(REELS, "template", "assets"), path.join(build, "assets"), { recursive: true });
  await rm(path.join(build, "assets", "fonts-correio"), { recursive: true, force: true });

  let foto;
  try {
    foto = await baixarFoto(r.imagem.url);
  } catch (e) {
    console.log(`  (foto da notícia indisponível: ${e.message}; usando fundo ilustrativo)`);
    foto = await fundoIlustrativo();
    r.imagem = { ...r.imagem, credito: "Imagem ilustrativa" };
  }
  const imgs = await recortes(foto, path.join(build, "assets", "img0"));
  const arquivos = imgs.map((f) => `assets/${path.basename(f)}`);

  console.log("  narração…");
  const voz = await narrar(r.blocos.map((b) => b.fala), path.join(build, "assets"), VOZ, VELOCIDADE);
  const blocos = r.blocos.map((b, i) => ({ ...voz.blocos[i], imagens: arquivos, credito: r.imagem.credito, dado: b.dado ?? null }));
  const base = { gancho: r.titulo, editoria: r.editoria, lugar: r.lugar, blocos, pergunta: r.pergunta, fontes: r.fontes, duracaoVoz: voz.duracao };
  const { duration } = buildNarradaVargem(base);
  const music = trilha(build, duration);
  await rm(path.join(build, "assets", "music"), { recursive: true, force: true });
  await rm(path.join(build, "assets", "voz"), { recursive: true, force: true });
  const { html } = buildNarradaVargem({ ...base, music });
  await writeFile(path.join(build, "index.html"), html);
  await writeFile(path.join(build, "roteiro.json"), JSON.stringify(r, null, 2));
  console.log(`  composição: ${build} (${duration}s)`);
  if (!render) return { build };

  const out = path.join(REELS, marca.pastaSaida, `vargem-narrado-${r.chave}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  const bin = path.join(REELS, "node_modules", ".bin", "hyperframes");
  const res = spawnSync(bin, ["render", build, "-o", out, "--quality", "delivery", "--quiet"], { stdio: "inherit" });
  if (res.status !== 0 || !existsSync(out)) throw new Error("Falha ao renderizar o reel narrado");
  inspecionarVideo(out);
  console.log(`✔ reel narrado: ${out}`);
  return { out, build };
}

/** Lugar que aparece na etiqueta: o distrito, se a notícia disser; senão a cidade */
const lugarDe = (a) => (a.city && !/vargem alta/i.test(a.city) ? a.city : "Vargem Alta");

/** Reel narrado de uma notícia do banco */
export async function narradoNoticia(idOrSlug, opts) {
  const a = await getArticle(idOrSlug);
  if (!a.image_url) throw new Error("Notícia sem foto");
  console.log(`▶ narrado (Vargem Alta Agora): ${a.title}`);
  const roteiro = await roteiroNarrado(a, {
    system: SYSTEM,
    blocos: BLOCOS,
    maxBlocos: 3,
    compartilhar: "Manda esse vídeo pra quem mora em Vargem Alta.",
  });
  console.log("  roteiro:", JSON.stringify(roteiro, null, 1));
  const feito = await renderizar(
    {
      chave: a.slug.slice(0, 60),
      titulo: roteiro.titulo,
      editoria: marca.editoria(a, CATEGORIES).name,
      lugar: lugarDe(a),
      fontes: a.source_name ?? "",
      pergunta: roteiro.pergunta,
      imagem: { url: a.image_url, credito: a.image_credit || (a.source_name ? `Foto: ${a.source_name}` : "") },
      blocos: roteiro.blocos,
    },
    opts,
  );
  return { ...feito, article: a, roteiro };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, id] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  if (cmd !== "noticia" || !id) {
    console.error("Uso: node scripts/narrado-vargem.mjs noticia <id-ou-slug> [--no-render]");
    process.exit(1);
  }
  narradoNoticia(id, { render: !process.argv.includes("--no-render") }).catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
