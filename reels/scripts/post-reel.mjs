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
  for (const model of (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash").split(",")) {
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
 */
export async function publicar({ marca, video, legenda, quando = null }) {
  if (!process.env.WOOPSOCIAL_API_KEY) throw new Error("Defina WOOPSOCIAL_API_KEY");
  // capa = primeiro frame (foto + título)
  const cover = video.replace(/\.mp4$/, "-capa.jpg");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-frames:v", "1", "-q:v", "2", cover]);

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

  const [videoId, coverId] = await Promise.all([
    upload(projectId, await readFile(video), path.basename(video), "video/mp4"),
    upload(projectId, await readFile(cover), path.basename(cover), "image/jpeg"),
  ]);

  const post = await woop("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: [{ text: legenda, media: [{ type: "MEDIA_LIBRARY", mediaId: videoId }] }],
      schedule: quando ? { type: "SCHEDULE_FOR_LATER", scheduledFor: quando.toISOString() } : { type: "PUBLISH_NOW" },
      autoDeleteMediaAfterPublish: true,
      socialAccounts: [
        { platform: "INSTAGRAM", socialAccountId: account.id, postType: "REEL", cover: { type: "MEDIA_LIBRARY", mediaId: coverId } },
      ],
    }),
  });
  console.log(`✔ reel ${quando ? `agendado para ${quando.toISOString()}` : "enviado"} em @${account.username} (post ${post.id})`);
  return post.id;
}

/**
 * Gera e posta o reel de uma notícia.
 * formato "cartao" (padrão): composição sem narração. formato "narrado": voz + legenda palavra por palavra (só Correio).
 */
export async function postReel(idOrSlug, { video, status, marca = MARCAS.moqueca, formato = "cartao" } = {}) {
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
  const postId = await publicar({ marca, video: made.out, legenda: garantirHashtags(await caption(article, marca), marca) });
  await setReelStatus(article.id, "postado", { [marca.colunas.post]: postId }, marca);
  return postId;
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
