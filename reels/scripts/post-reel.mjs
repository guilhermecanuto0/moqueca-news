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
  const r = await woop(`/media?projectId=${projectId}`, { method: "POST", body: form });
  return r.mediaId;
}

const CAPTION_SYSTEM = `Você escreve legendas de Reels do Instagram para o moqueca.news, portal de notícias do Espírito Santo.
Formato obrigatório:
- 1ª linha: um emoji relacionado + o título curto da notícia.
- Linha em branco, depois 2 a 3 frases curtas com o essencial, só com fatos do texto.
- Linha em branco, depois: "📲 Leia completo: link na bio"
- Linha em branco, depois 4 a 6 hashtags, sempre incluindo #moquecanews e #ES (sem acentos).
Tom: direto, informativo, sem sensacionalismo. Até 600 caracteres.`;

async function caption(a) {
  const fallback = `🌊 ${a.title}\n\n${a.subtitle}\n\n📲 Leia completo: link na bio\n\n#moquecanews #ES #EspiritoSanto`;
  if (!process.env.GEMINI_API_KEY) return fallback;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
  for (const model of (process.env.GEMINI_MODELS || "gemini-2.5-flash-lite,gemini-2.5-flash").split(",")) {
    try {
      const r = await ai.models.generateContent({
        model: model.trim(),
        contents: `Título: ${a.title}\nLinha fina: ${a.subtitle}\nCidade: ${a.city ?? "—"}\n\nTexto:\n${a.body.slice(0, 3000)}`,
        config: { systemInstruction: CAPTION_SYSTEM },
      });
      if (r.text?.trim().length > 40) return r.text.trim().slice(0, 2100);
    } catch {
      /* próximo modelo */
    }
  }
  return fallback;
}

export async function postReel(idOrSlug, { video, status } = {}) {
  if (!process.env.WOOPSOCIAL_API_KEY) throw new Error("Defina WOOPSOCIAL_API_KEY");
  if (status) await setReelStatus(idOrSlug, "gerando");
  const a = video ? await getArticle(idOrSlug) : null;
  const made = video ? { out: video, article: a } : await makeReel(idOrSlug);
  const article = made.article;

  // capa = primeiro frame (foto + título)
  const cover = made.out.replace(/\.mp4$/, "-capa.jpg");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", made.out, "-frames:v", "1", "-q:v", "2", cover]);

  const projects = await woop("/projects");
  const projectId = process.env.WOOPSOCIAL_PROJECT_ID || projects[0]?.id;
  const accounts = await woop(`/social-accounts?projectId=${projectId}`);
  const account = accounts.find((x) => x.platform === "INSTAGRAM" && x.status === "CONNECTED");
  if (!account) throw new Error("Nenhuma conta do Instagram conectada no WoopSocial");

  const [videoId, coverId, text] = await Promise.all([
    upload(projectId, await readFile(made.out), path.basename(made.out), "video/mp4"),
    upload(projectId, await readFile(cover), path.basename(cover), "image/jpeg"),
    caption(article),
  ]);

  const post = await woop("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: [{ text, media: [{ type: "MEDIA_LIBRARY", mediaId: videoId }] }],
      schedule: { type: "PUBLISH_NOW" },
      autoDeleteMediaAfterPublish: true,
      socialAccounts: [
        { platform: "INSTAGRAM", socialAccountId: account.id, postType: "REEL", cover: { type: "MEDIA_LIBRARY", mediaId: coverId } },
      ],
    }),
  });
  console.log(`✔ reel enviado para @${account.username} (post ${post.id})`);

  await setReelStatus(article.id, "postado", { ig_reel_post_id: post.id });
  return post.id;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const id = args.find((x) => !x.startsWith("--") && !x.endsWith(".mp4"));
  const vi = args.indexOf("--video");
  if (!id) {
    console.error("Uso: npm run post -- <id-ou-slug> [--video arquivo.mp4]");
    process.exit(1);
  }
  postReel(id, { video: vi >= 0 ? path.resolve(args[vi + 1]) : undefined, status: args.includes("--status") }).catch((e) => {
    console.error("✖", e.message);
    process.exit(1);
  });
}
