// Gera o reel e publica no Instagram (Reels) via WoopSocial
// Uso: npm run post -- <id-ou-slug> [--video arquivo.mp4]
import "./env.mjs";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { GoogleGenAI } from "@google/genai";
import { makeReel, getArticle } from "./make-reel.mjs";
import { setReelStatus } from "./reel-status.mjs";
import { MARCAS, marcaDosArgs, semOpcoes, garantirHashtags } from "./marcas.mjs";
import { MODELOS } from "./modelos.mjs";
import { revisar } from "./banca.mjs";

const API = "https://api.woopsocial.com/v1";

async function woop(p, init = {}) {
  const res = await fetch(`${API}${p}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.WOOPSOCIAL_API_KEY?.trim()}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(180000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`WoopSocial ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function upload(projectId, buf, name, type) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type }), name);
  // o WoopSocial às vezes devolve 502 no envio do vídeo: tenta de novo (repetir o envio da mídia não publica nada)
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await woop(`/media?projectId=${projectId}`, { method: "POST", body: form });
      return r.mediaId;
    } catch (e) {
      if (tentativa >= 4 || /WoopSocial 4\d\d/.test(e.message)) throw e;
      console.warn(`  (envio de ${name} falhou: ${e.message.slice(0, 60)}; tentando de novo)`);
      await new Promise((ok) => setTimeout(ok, tentativa * 15000));
    }
  }
}

async function caption(a, marca) {
  const fallback = marca.legendaReserva(a);
  if (!process.env.GEMINI_API_KEY) return fallback;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  for (const model of MODELOS) {
    try {
      const r = await ai.models.generateContent({
        model: model.trim(),
        contents: `Título: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\nVeículo de origem: ${a.source_name ?? "—"}\n\nTexto:\n${a.body.slice(0, 3000)}`,
        config: { systemInstruction: marca.legendaSystem },
      });
      if (r.text?.trim().length > 40) return r.text.trim().slice(0, 2100);
    } catch {
      /* próximo modelo */
    }
  }
  return fallback;
}

/** Situação da publicação no Instagram: "PUBLISHED", "FAILED"... (null se não deu para consultar) */
export async function situacaoPost(postId) {
  try {
    return (await woop(`/posts/${postId}`)).socialAccountPosts?.[0]?.deliveryStatus ?? null;
  } catch {
    return null;
  }
}

/**
 * Envia um vídeo pronto ao Instagram da marca (via WoopSocial). Devolve o id da publicação.
 * quando: Date para agendar; sem ela, publica na hora.
 * tipo: "REEL" (padrão) ou "STORY" (o mesmo vídeo, nos stories de quem segue).
 * teste: reel de teste do Instagram (mostrado primeiro a quem não segue; vai para o perfil se for bem).
 */
export async function publicar({ marca, video, legenda, quando = null, tipo = "REEL", teste = false }) {
  if (!process.env.WOOPSOCIAL_API_KEY) throw new Error("Defina WOOPSOCIAL_API_KEY");
  const story = tipo === "STORY";
  // capa = primeiro frame (foto + título)
  const cover = video.replace(/\.mp4$/, "-capa.jpg");
  if (!story) spawnSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-frames:v", "1", "-q:v", "2", cover]);

  const projects = await woop("/projects");
  const projectId = process.env.WOOPSOCIAL_PROJECT_ID || projects[0]?.id;
  const accounts = await woop(`/social-accounts?projectId=${projectId}`);
  // cada marca posta no próprio perfil; nunca no perfil da outra
  const ig = accounts.filter((x) => x.platform === "INSTAGRAM" && x.status === "CONNECTED");
  const alvo = marca.perfil.replace(/^@/, "").toLowerCase();
  let account = ig.find((x) => String(x.username ?? "").replace(/^@/, "").toLowerCase() === alvo);
  if (!account && marca.id === "moqueca" && ig.length === 1) account = ig[0];
  if (!account)
    throw new Error(
      `Perfil @${alvo} não está conectado no WoopSocial (conectados: ${ig.map((x) => "@" + x.username).join(", ") || "nenhum"})`,
    );

  // publicar na hora: acompanha o post e, se o Instagram estourar o tempo de processamento do vídeo
  // ("video container did not become ready"), envia de novo (falhou = nada foi ao ar, então não duplica)
  const vigiar = !quando && process.env.WOOP_SEM_REPETIR !== "1";
  for (let tentativa = 1; ; tentativa++) {
    const id = await enviarPost({ story, teste, account, projectId, video, cover, legenda, quando });
    if (!vigiar || tentativa >= 3) return depois(id);
    const situacao = await esperarEntrega(id);
    if (situacao !== "FAILED") return depois(id);
    const erro = await erroPost(id);
    if (!/container did not become ready|IN_PROGRESS|timeout|temporar/i.test(erro ?? "")) return depois(id);
    console.warn(`  (Instagram não processou o vídeo a tempo: post ${id} falhou; tentando de novo em ${tentativa * 2} min)`);
    await new Promise((ok) => setTimeout(ok, tentativa * 120000));
  }

  async function depois(id) {
    if (!story && !teste) await publicarCruzado({ marca, accounts, projectId, video, legenda, quando });
    return id;
  }
}

/** Espera o post publicado na hora sair do "enviando": devolve PUBLISHED, FAILED ou null (não deu para saber) */
async function esperarEntrega(postId, minutos = 6) {
  const fim = Date.now() + minutos * 60000;
  while (Date.now() < fim) {
    await new Promise((ok) => setTimeout(ok, 20000));
    const s = await situacaoPost(postId);
    if (s === "PUBLISHED" || s === "FAILED") return s;
  }
  return null;
}

async function erroPost(postId) {
  try {
    return (await woop(`/posts/${postId}`)).socialAccountPosts?.[0]?.errorMessage ?? "";
  } catch {
    return "";
  }
}

/** Sobe vídeo e capa e cria o post. Cada tentativa sobe a mídia de novo (o WoopSocial pode apagar a do post que falhou). */
async function enviarPost({ story, teste, account, projectId, video, cover, legenda, quando }) {
  const [videoId, coverId] = await Promise.all([
    upload(projectId, await readFile(video), path.basename(video), "video/mp4"),
    story ? null : upload(projectId, await readFile(cover), path.basename(cover), "image/jpeg"),
  ]);

  const conta = story
    ? { platform: "INSTAGRAM", socialAccountId: account.id, postType: "STORY" }
    : {
        platform: "INSTAGRAM",
        socialAccountId: account.id,
        postType: "REEL",
        cover: { type: "MEDIA_LIBRARY", mediaId: coverId },
        // o próprio Instagram decide se leva aos seguidores, pelo desempenho
        ...(teste && { trialParams: { graduationStrategy: "SS_PERFORMANCE" } }),
      };
  const post = await woop("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: [{ text: legenda, media: [{ type: "MEDIA_LIBRARY", mediaId: videoId }] }],
      schedule: quando ? { type: "SCHEDULE_FOR_LATER", scheduledFor: quando.toISOString() } : { type: "PUBLISH_NOW" },
      autoDeleteMediaAfterPublish: true,
      socialAccounts: [conta],
    }),
  });
  const nome = story ? "story" : teste ? "reel de teste" : "reel";
  console.log(`✔ ${nome} ${quando ? `agendado para ${quando.toISOString()}` : "enviado"} em @${account.username} (post ${post.id})`);
  return post.id;
}

/**
 * O mesmo reel no Facebook (Reels) e no YouTube (Shorts), num post separado: se falhar, o Instagram não é afetado.
 * Só com a conta indicada na marca (marca.cruzado, ex.: WOOPSOCIAL_FB_MOQUECA) e conectada no WoopSocial,
 * para uma marca nunca postar na página da outra.
 */
async function publicarCruzado({ marca, accounts, projectId, video, legenda, quando }) {
  const nomeDe = (x) => [x.username, x.name, x.displayName].filter(Boolean).map((n) => String(n).replace(/^@/, "").toLowerCase());
  const contas = [];
  for (const [platform, alvo] of Object.entries(marca.cruzado ?? {})) {
    if (!alvo) continue;
    const c = accounts.find((x) => x.platform === platform && x.status === "CONNECTED" && nomeDe(x).includes(alvo.replace(/^@/, "").toLowerCase()));
    if (!c) {
      console.warn(`  (${platform}: conta "${alvo}" não está conectada no WoopSocial; sem cruzado)`);
      continue;
    }
    if (platform === "FACEBOOK") contas.push({ platform, socialAccountId: c.id, postType: "REEL" });
    if (platform === "YOUTUBE") {
      const titulo = legenda.split("\n")[0].replace(/^📍\s*/, "").replace(/\s+/g, " ").trim();
      contas.push({ platform, socialAccountId: c.id, title: `${titulo.slice(0, 90)} #shorts`, privacy: "public", madeForKids: false, category: "25" });
    }
  }
  if (!contas.length) return null;
  try {
    const videoId = await upload(projectId, await readFile(video), path.basename(video), "video/mp4");
    const post = await woop("/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: [{ text: legenda, media: [{ type: "MEDIA_LIBRARY", mediaId: videoId }] }],
        schedule: quando ? { type: "SCHEDULE_FOR_LATER", scheduledFor: quando.toISOString() } : { type: "PUBLISH_NOW" },
        autoDeleteMediaAfterPublish: true,
        socialAccounts: contas,
      }),
    });
    console.log(`✔ cruzado (${contas.map((c) => c.platform).join(", ")}) post ${post.id}`);
    return post.id;
  } catch (e) {
    console.warn(`  (cruzado não saiu: ${e.message.slice(0, 160)})`);
    return null;
  }
}

/** Story com o mesmo vídeo, um pouco depois do reel. Falha no story nunca derruba o reel. */
export async function publicarStory({ marca, video, quando = null, atraso = 20 }) {
  try {
    const hora = new Date(Math.max((quando ?? new Date()).getTime(), Date.now()) + atraso * 60e3);
    return await publicar({ marca, video, legenda: "", quando: hora, tipo: "STORY" });
  } catch (e) {
    console.warn(`  (story não saiu: ${e.message.slice(0, 160)})`);
    return null;
  }
}

/**
 * Gera e posta o reel de uma notícia.
 * formato "cartao" (padrão): composição sem narração. formato "narrado": voz + legenda palavra por palavra (só Correio).
 */
export async function postReel(idOrSlug, opts = {}) {
  return (await gerarEPostar(idOrSlug, opts)).postId;
}

/**
 * Como postReel, mas devolve também o vídeo e a notícia (para o story).
 * soStory: a notícia vai só para o story (serviço e agenda), sem reel.
 */
export async function gerarEPostar(idOrSlug, { video, status, marca = MARCAS.moqueca, formato = "cartao", quando = null, soStory = false } = {}) {
  if (!process.env.WOOPSOCIAL_API_KEY) throw new Error("Defina WOOPSOCIAL_API_KEY");
  if (status) await setReelStatus(idOrSlug, "gerando", {}, marca);
  let made;
  if (video) made = { out: video, article: await getArticle(idOrSlug) };
  else if (formato === "narrado") {
    try {
      const { narradoNoticia } = await import("./narrado.mjs");
      made = await narradoNoticia(idOrSlug);
    } catch (e) {
      // sem voz (serviço fora do ar, por exemplo): o reel sai como cartão em vez de não sair
      console.warn(`  (narrado falhou: ${e.message}; seguindo com o cartão)`);
      made = await makeReel(idOrSlug, { marca });
    }
  } else made = await makeReel(idOrSlug, { marca });
  const article = made.article;
  if (soStory) {
    const postId = await publicar({ marca, video: made.out, legenda: "", quando, tipo: "STORY" });
    // "story" também tira a notícia da fila, mas não conta como reel no intervalo entre reels
    await setReelStatus(article.id, "story", { [marca.colunas.post]: postId }, marca);
    return { postId, video: made.out, article };
  }
  let legenda = garantirHashtags(await caption(article, marca), marca);
  if (marca.chamadaCompartilhar) legenda = garantirChamada(legenda, marca.chamadaCompartilhar(article));
  if (marca.siga) legenda = garantirSiga(legenda, marca.siga);
  // Correio: a legenda também passa pela banca. Se a da IA for reprovada, tenta a legenda simples (título, linha fina,
  // fonte) antes de desistir: o vídeo já foi aprovado e o horário não fica vazio por causa da legenda.
  if (marca.id === "correio") {
    const revisada = async (t) => garantirSiga(garantirHashtags((await revisar("legenda", { texto: t }, article)).texto, marca), marca.siga);
    try {
      legenda = await revisada(legenda);
    } catch (e) {
      if (/sem IA|incompleta/.test(e.message)) throw e;
      console.warn(`  (legenda da IA reprovada; tentando a legenda simples: ${e.message.slice(0, 120)})`);
      legenda = await revisada(garantirHashtags(marca.legendaReserva(article), marca));
    }
  }
  const postId = await publicar({ marca, video: made.out, legenda, quando });
  await setReelStatus(article.id, "postado", { [marca.colunas.post]: postId }, marca);
  return { postId, video: made.out, article };
}

/** Pedido para seguir, logo depois do pedido de compartilhar (ou antes da fonte), se a legenda ainda não tem */
export function garantirSiga(legenda, siga) {
  if (!siga || /siga @/i.test(legenda)) return legenda;
  const linhas = legenda.split("\n");
  let i = linhas.findIndex((l) => /manda (esse|este|pra|para)|compartilh/i.test(l));
  if (i >= 0) linhas.splice(i + 1, 0, siga);
  else {
    i = linhas.findIndex((l) => /^(fonte|fontes)\b/i.test(l.trim()) || l.trim().startsWith("#"));
    if (i < 0) return `${legenda.trimEnd()}\n\n${siga}`;
    linhas.splice(i, 0, siga, "");
  }
  return linhas.join("\n");
}

/** Pedido de compartilhar na legenda, antes da fonte (se a IA já não pediu) */
export function garantirChamada(legenda, chamada) {
  if (/compartilh|manda (esse|este|pra|para)|envie para/i.test(legenda)) return legenda;
  const linhas = legenda.split("\n");
  const i = linhas.findIndex((l) => /^(fonte|fontes)\b/i.test(l.trim()) || l.trim().startsWith("#"));
  if (i < 0) return `${legenda.trimEnd()}\n\n${chamada}`;
  linhas.splice(i, 0, chamada, "");
  return linhas.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const id = semOpcoes(args).find((x) => !x.endsWith(".mp4"));
  const vi = args.indexOf("--video");
  if (!id) {
    console.error("Uso: npm run post -- <id-ou-slug> [--marca correio] [--video arquivo.mp4]");
    process.exit(1);
  }
  postReel(id, { video: vi >= 0 ? path.resolve(args[vi + 1]) : undefined, status: args.includes("--status"), marca: marcaDosArgs(args), formato: args.includes("--formato") ? args[args.indexOf("--formato") + 1] : "cartao" }).catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
