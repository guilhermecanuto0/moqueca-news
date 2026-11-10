import "server-only";
import type { Article } from "./types";
import { renderCard } from "./social-card";
import { instagramCaption } from "./ai";

/**
 * Publicação no Instagram via WoopSocial (https://docs.woopsocial.com).
 * Cada notícia vira 2 publicações: um post no feed (com legenda) e um story.
 */
const API = "https://api.woopsocial.com/v1";

export function socialEnabled() {
  return !!process.env.WOOPSOCIAL_API_KEY;
}

async function woop<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.WOOPSOCIAL_API_KEY?.trim()}`, ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`WoopSocial ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

type Account = { id: string; platform: string; username: string; status: string };

let target: { projectId: string; account: Account } | null = null;

/** Descobre o projeto e a conta do Instagram conectada */
async function instagramTarget() {
  if (target) return target;
  const projects = await woop<{ id: string }[]>("/projects");
  const projectId = process.env.WOOPSOCIAL_PROJECT_ID || projects[0]?.id;
  if (!projectId) throw new Error("Nenhum projeto encontrado no WoopSocial");
  const accounts = await woop<Account[]>(`/social-accounts?projectId=${projectId}`);
  const account = accounts.find((a) => a.platform === "INSTAGRAM" && a.status === "CONNECTED");
  if (!account) throw new Error("Nenhuma conta do Instagram conectada no WoopSocial");
  target = { projectId, account };
  return target;
}

async function uploadImage(projectId: string, jpg: Buffer, name: string) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(jpg)], { type: "image/jpeg" }), name);
  const r = await woop<{ mediaId: string }>(`/media?projectId=${projectId}`, { method: "POST", body: form });
  return r.mediaId;
}

type CreatedPost = { id: string; socialAccountPosts: { deliveryStatus: string }[] };

async function publish(accountId: string, postType: "POST" | "STORY", mediaId: string, text?: string) {
  const body = {
    content: [{ ...(text ? { text } : {}), media: [{ type: "MEDIA_LIBRARY", mediaId }] }],
    schedule: { type: "PUBLISH_NOW" },
    autoDeleteMediaAfterPublish: true,
    socialAccounts: [{ platform: "INSTAGRAM", socialAccountId: accountId, postType }],
  };
  return woop<CreatedPost>("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type PostStatus = {
  status: "NOT_STARTED" | "SENDING" | "PUBLISHED" | "FAILED" | string;
  url?: string;
  error?: string;
};

/** Situação de uma publicação no WoopSocial */
export async function getPostStatus(postId: string): Promise<PostStatus> {
  const p = await woop<{ socialAccountPosts: Record<string, unknown>[] }>(`/posts/${postId}`);
  const sap = p.socialAccountPosts?.[0] ?? {};
  // o link e o erro podem vir em campos diferentes conforme a etapa: procura nos dois níveis
  const find = (key: string): string | undefined => {
    if (typeof sap[key] === "string") return sap[key] as string;
    for (const v of Object.values(sap)) {
      if (v && typeof v === "object" && typeof (v as Record<string, unknown>)[key] === "string") {
        return (v as Record<string, string>)[key];
      }
    }
    return undefined;
  };
  return { status: String(sap.deliveryStatus ?? "NOT_STARTED"), url: find("externalPostUrl"), error: find("errorMessage") };
}

export type InstagramResult = { feedPostId: string; storyPostId: string; caption: string; username: string };

/** Gera as artes e a legenda e publica no feed + stories */
export async function publishToInstagram(a: Article): Promise<InstagramResult> {
  if (!socialEnabled()) throw new Error("Defina WOOPSOCIAL_API_KEY para postar no Instagram");
  const { projectId, account } = await instagramTarget();
  const [feedJpg, storyJpg, caption] = await Promise.all([
    renderCard(a, "feed"),
    renderCard(a, "story"),
    instagramCaption(a),
  ]);
  const feedMedia = await uploadImage(projectId, feedJpg, `${a.slug}-feed.jpg`);
  const storyMedia = await uploadImage(projectId, storyJpg, `${a.slug}-story.jpg`);
  const feed = await publish(account.id, "POST", feedMedia, caption);
  const story = await publish(account.id, "STORY", storyMedia);
  return { feedPostId: feed.id, storyPostId: story.id, caption, username: account.username };
}
