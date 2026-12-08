// Reel NARRADO do Vargem Alta Agora (@vargemaltaagora): notícia de Vargem Alta com roteiro da IA.
// Mesma máquina do moqueca (foto em tela cheia com cortes, gancho, legenda palavra por palavra), com o visual
// e a voz do Vargem Alta Agora. Notícia (roteiro da IA) e curiosidade (roteiro checado à mão em pautas/vargem.json,
// fotos livres em acervo/acervo-vargem.json; sem foto, entra uma foto ilustrativa do acervo, nunca tela vazia).
// Uso:
//   node scripts/narrado-vargem.mjs noticia <id-ou-slug> [--no-render]
//   node scripts/narrado-vargem.mjs pauta <id-da-pauta> [--no-render] [--publicar]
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
import { narrar } from "./voz.mjs";
import { roteiroNarrado } from "./roteiro-narrado.mjs";
import { buildNarradaVargem } from "./composicao-narrada-vargem.mjs";
import { inspecionarVideo } from "./banca.mjs";
import { dia } from "./agenda.mjs";
export { comprimir } from "./narrado-moqueca.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marca = MARCAS.vargem;
const UA = { "User-Agent": "VargemAltaAgoraBot/1.0 (reels de notícias de Vargem Alta; Instagram @vargemaltaagora)" };
// Francisca, mais grave e mais calma que a do moqueca (Francisca +18%). A Thalita (multilíngue) puxava nomes
// para sotaque estrangeiro ("Mari Fernandez", "Vargem Alta"); o edge-tts só tem 3 vozes nativas do Brasil.
const VOZ = process.env.VARGEM_VOZ || "pt-BR-FranciscaNeural";
const VELOCIDADE = process.env.VARGEM_VOZ_VELOCIDADE || "+10%";
const TOM = process.env.VARGEM_VOZ_TOM || "-4Hz";

const SYSTEM = `Você é a locutora do Vargem Alta Agora (@vargemaltaagora), perfil de notícias de Vargem Alta (ES) no Instagram.
Tom profissional e atual: claro, sóbrio, verbo no presente, como uma repórter local que conhece a cidade. Sem gíria e sem exagero.
Escreva a narração de um reel CURTO, de 15 a 22 segundos, sobre a notícia abaixo (de Vargem Alta ou da região), em 3 blocos.
Regras:
- "titulo" é o GANCHO que aparece no topo do vídeo e na capa: 3 a 7 palavras, o fato mais forte e concreto
  (ex.: "Alerta de chuva forte até sexta", "PM apreende drogas na ES-164"). Sem ponto final, sem pergunta.
- Use APENAS fatos do texto. Não invente números, nomes, datas, bairros, distritos nem declarações.
- O 1º bloco COMEÇA com uma frase de no máximo 8 palavras, terminada em ponto, com o fato mais concreto do texto.
  Sem "Você sabia", sem pergunta. Depois, no mesmo bloco, uma frase com o essencial.
- Diga onde foi (Vargem Alta, o distrito, a localidade ou a rodovia, se o texto disser) no 1º ou no 2º bloco.
  Se o fato for de outra cidade da região (Cachoeiro, Castelo...), diga a cidade já no 1º bloco e nunca diga que foi em Vargem Alta.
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

const acervo = () => readFile(path.join(REELS, "acervo", "acervo-vargem.json"), "utf8").then(JSON.parse);
export const pautas = () => readFile(path.join(REELS, "pautas", "vargem.json"), "utf8").then(JSON.parse);
const creditoAcervo = (f) => `Foto: ${f.autor} (${f.licenca.replace(/^Public domain$/i, "domínio público")})`;
const chaveImagem = (im) => im.arquivo ?? im.url;

// fotos do acervo para quando falta foto: as do distrito primeiro, depois as paisagens da cidade
const ILUSTRATIVAS = {
  jacigua: ["distrito-jacigua", "matriz-jacigua", "igreja-jacigua", "pontilhao-jacigua"],
  geral: ["horizonte", "mirante", "boa-esperanca", "distrito-jacigua", "frade-freira-serra"],
};
async function fotoIlustrativa(lugar = "", usadas = new Set()) {
  const chave = lugar.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const ids = [...(ILUSTRATIVAS[chave] ?? []), ...ILUSTRATIVAS.geral];
  const fotos = await acervo();
  const lista = ids.map((id) => fotos.find((f) => f.id === id)).filter(Boolean);
  const f = lista.find((x) => !usadas.has(path.join(REELS, x.arquivo))) ?? lista[0];
  if (!f) throw new Error("Acervo de Vargem Alta vazio: sem foto ilustrativa");
  return f;
}

/**
 * Monta e renderiza o reel. Cada bloco tem a própria imagem: {url} (foto da notícia) ou {arquivo} (acervo).
 * Bloco sem foto (ou com a foto da notícia recusada) recebe uma foto ilustrativa do acervo; nunca sai tela vazia.
 */
async function renderizar(r, { render = true } = {}) {
  const build = path.join(REELS, "build", `vargem-narrado-${r.chave}`);
  await rm(build, { recursive: true, force: true });
  await mkdir(build, { recursive: true });
  await cp(path.join(REELS, "template", "assets"), path.join(build, "assets"), { recursive: true });
  await rm(path.join(build, "assets", "fonts-correio"), { recursive: true, force: true });

  // toda cena tem foto de verdade: sem a foto da notícia (site recusou, link quebrado, foto pequena demais),
  // entra uma foto do acervo de Vargem Alta, com o crédito marcado como imagem ilustrativa. Nunca tela vazia.
  const usadas = new Set(r.blocos.map((b) => b.imagem.arquivo).filter(Boolean));
  for (const b of r.blocos) {
    if (b.imagem.arquivo) continue;
    if (b.imagem.url && !b.imagem.falhou) {
      try {
        const buf = await baixarFoto(b.imagem.url);
        const { width = 0, height = 0 } = await sharp(buf).metadata();
        if (Math.min(width, height) < 400) throw new Error(`foto pequena demais (${width}x${height})`);
        for (const x of r.blocos) if (x.imagem.url === b.imagem.url) x.imagem = { ...x.imagem, buffer: buf };
        continue;
      } catch (e) {
        console.log(`  (foto da notícia indisponível: ${e.message}; usando foto ilustrativa do acervo)`);
        for (const x of r.blocos) if (x.imagem.url === b.imagem.url) x.imagem = { ...x.imagem, falhou: true };
      }
    }
    if (b.imagem.buffer) continue;
    const f = await fotoIlustrativa(r.lugar, usadas);
    usadas.add(path.join(REELS, f.arquivo));
    // uma foto diferente por bloco, para o vídeo não ficar parado na mesma paisagem
    b.imagem = { arquivo: path.join(REELS, f.arquivo), credito: `Imagem ilustrativa · ${creditoAcervo(f)}` };
  }
  const semFoto = r.blocos.filter((b) => !b.imagem.arquivo && !b.imagem.buffer);
  if (semFoto.length) throw new Error(`${semFoto.length} bloco(s) sem foto: o reel não sai com tela vazia`);

  const arquivos = new Map();
  for (const b of r.blocos) {
    const chave = chaveImagem(b.imagem);
    if (arquivos.has(chave)) continue;
    const feitos = await recortes(b.imagem.buffer ?? b.imagem.arquivo, path.join(build, "assets", `img${arquivos.size}`));
    arquivos.set(chave, feitos.map((f) => `assets/${path.basename(f)}`));
  }

  console.log("  narração…");
  const voz = await narrar(r.blocos.map((b) => b.fala), path.join(build, "assets"), VOZ, VELOCIDADE, TOM);
  const blocos = r.blocos.map((b, i) => ({
    ...voz.blocos[i],
    imagens: arquivos.get(chaveImagem(b.imagem)) ?? [...arquivos.values()][0],
    credito: b.imagem.credito ?? "",
    dado: b.dado ?? null,
  }));
  const base = { gancho: r.gancho ?? r.titulo, editoria: r.editoria, lugar: r.lugar, blocos, pergunta: r.pergunta, fontes: r.fontes, duracaoVoz: voz.duracao };
  const { duration } = buildNarradaVargem(base);
  const music = trilha(build, duration);
  await rm(path.join(build, "assets", "music"), { recursive: true, force: true });
  await rm(path.join(build, "assets", "voz"), { recursive: true, force: true });
  const { html } = buildNarradaVargem({ ...base, music });
  await writeFile(path.join(build, "index.html"), html);
  await writeFile(path.join(build, "roteiro.json"), JSON.stringify(r, (k, v) => (k === "buffer" ? undefined : v), 2));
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
    compartilhar: /vargem alta/i.test(`${a.city ?? ""} ${a.title}`) ? "Manda esse vídeo pra quem mora em Vargem Alta." : "Manda esse vídeo pra quem precisa saber disso.",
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
      blocos: roteiro.blocos.map((b) => ({ ...b, imagem: { url: a.image_url, credito: a.image_credit || (a.source_name ? `Foto: ${a.source_name}` : "") } })),
    },
    opts,
  );
  return { ...feito, article: a, roteiro };
}

/** Reel narrado de uma curiosidade de Vargem Alta (roteiro escrito e checado à mão) */
export async function narradoPauta(pauta, opts) {
  console.log(`▶ narrado (curiosidade, Vargem Alta Agora): ${pauta.titulo}`);
  const fotos = new Map((await acervo()).map((f) => [f.id, f]));
  const blocos = pauta.blocos.map((b) => {
    // pauta sem foto no bloco ("fundo" ou vazio): renderizar põe uma foto ilustrativa do acervo
    if (!b.imagem || b.imagem === "fundo") return { fala: b.fala, dado: b.dado ?? null, imagem: {} };
    const f = fotos.get(b.imagem);
    if (!f) throw new Error(`Imagem "${b.imagem}" não está no acervo do Vargem Alta Agora`);
    return { fala: b.fala, dado: b.dado ?? null, imagem: { arquivo: path.join(REELS, f.arquivo), credito: creditoAcervo(f) } };
  });
  const feito = await renderizar(
    { chave: pauta.id, titulo: pauta.titulo, gancho: pauta.gancho, editoria: pauta.editoria, lugar: pauta.lugar ?? "Vargem Alta", fontes: pauta.fontes, pergunta: pauta.pergunta, blocos },
    opts,
  );
  return { ...feito, pauta, legenda: legendaPauta(pauta) };
}

/** Legenda da curiosidade: lugar na frente (busca do Instagram), fontes, pedido de compartilhar e de seguir */
export function legendaPauta(pauta) {
  const lugar = !pauta.lugar || pauta.lugar === "Vargem Alta" ? "Vargem Alta (ES)" : `${pauta.lugar}, Vargem Alta (ES)`;
  return [
    `📍 ${lugar} | ${pauta.titulo}`,
    "",
    pauta.blocos[0].fala,
    "",
    `${pauta.pergunta} 👇`,
    "📲 Manda pra quem é de Vargem Alta e não sabia disso.",
    "👉 Siga @vargemaltaagora e saiba o que acontece na cidade.",
    "",
    `Fontes: ${pauta.fontes}. Fotos creditadas no vídeo.`,
    "",
    garantirHashtags(pauta.hashtags.map((h) => `#${h}`).join(" "), marca),
  ].join("\n");
}

// ---- curiosidades já postadas: arquivo privado no Supabase Storage (bucket "vargem") ----
const sb = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const BUCKET = "vargem";
const ESTADO = "pautas-postadas.json";

async function pautasPostadas() {
  const { data, error } = await sb().storage.from(BUCKET).download(ESTADO);
  if (error) return {};
  return JSON.parse(await data.text());
}

async function salvarPostadas(atual) {
  const s = sb().storage;
  if ((await s.getBucket(BUCKET)).error) await s.createBucket(BUCKET, { public: false });
  const { error } = await s.from(BUCKET).upload(ESTADO, Buffer.from(JSON.stringify(atual, null, 1)), { contentType: "application/json", upsert: true });
  if (error) console.warn("  (não salvou o estado das pautas:", error.message + ")");
}

export async function marcarPautaPostada(id, postId, quando = new Date(), vaga = null) {
  const atual = await pautasPostadas();
  atual[id] = { postado_em: quando.toISOString(), post: postId, ...(vaga && { vaga }) };
  await salvarPostadas(atual);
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

/** Sem vídeos adiantados: a curiosidade é gerada na própria execução */
export const baixarPronto = async () => null;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, id] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  if (!["noticia", "pauta"].includes(cmd) || !id) {
    console.error("Uso: node scripts/narrado-vargem.mjs noticia|pauta <id> [--no-render]");
    process.exit(1);
  }
  const opts = { render: !process.argv.includes("--no-render") };
  const fazer =
    cmd === "pauta"
      ? pautas().then((l) => {
          const p = l.find((x) => x.id === id);
          if (!p) throw new Error(`Pauta "${id}" não existe em pautas/vargem.json`);
          return narradoPauta(p, opts).then(async (f) => {
            console.log("\nLegenda:\n" + f.legenda);
            if (!process.argv.includes("--publicar") || !f.out) return;
            // publica na hora (manual): vídeo comprimido, story junto, e a pauta marcada como postada
            const { publicar } = await import("./post-reel.mjs");
            const { comprimir } = await import("./narrado-moqueca.mjs");
            const video = comprimir(f.out);
            const postId = await publicar({ marca, video, legenda: f.legenda });
            await marcarPautaPostada(p.id, postId, new Date());
            await publicar({ marca, video, legenda: "", tipo: "STORY" }).catch((e) => console.warn("  (story não saiu:", e.message + ")"));
          });
        })
      : narradoNoticia(id, opts);
  fazer.catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
