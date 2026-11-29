import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Article, ArticleStatus, CategorySlug, NewArticle } from "./types";
import { uniqueSlug } from "./utils";
import { seedArticles } from "./seed";

/**
 * Camada de dados do moqueca.news.
 * - Com NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY: usa o Supabase.
 * - Sem eles: usa um arquivo JSON local (data/local-db.json) para demonstração.
 */

export interface ListOptions {
  category?: CategorySlug;
  limit?: number;
  offset?: number;
  q?: string;
  excludeIds?: string[];
}

export function isDemoMode() {
  return !(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// ---------------------------------------------------------------- Supabase

let supabase: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!supabase) {
    supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } },
    );
  }
  return supabase;
}

// ---------------------------------------------------------------- Local JSON

const DB_FILE = path.join(process.cwd(), "data", "local-db.json");

async function readLocal(): Promise<Article[]> {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8")) as Article[];
  } catch {
    const seeded = seedArticles();
    await writeLocal(seeded);
    return seeded;
  }
}

async function writeLocal(rows: Article[]) {
  await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(rows, null, 2));
}

const byPublishedDesc = (a: Article, b: Article) =>
  (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at);

function matchesQuery(a: Article, q: string) {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hay = norm(`${a.title} ${a.subtitle} ${a.body} ${a.tags.join(" ")} ${a.city ?? ""}`);
  return norm(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

// ---------------------------------------------------------------- API pública

export async function listPublished(opts: ListOptions = {}): Promise<Article[]> {
  const { category, limit = 20, offset = 0, q, excludeIds = [] } = opts;
  if (isDemoMode()) {
    let rows = (await readLocal()).filter((a) => a.status === "published");
    if (category) rows = rows.filter((a) => a.category === category);
    if (q) rows = rows.filter((a) => matchesQuery(a, q));
    if (excludeIds.length) rows = rows.filter((a) => !excludeIds.includes(a.id));
    return rows.sort(byPublishedDesc).slice(offset, offset + limit);
  }
  let query = sb()
    .from("articles")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (category) query = query.eq("category", category);
  if (q) query = query.textSearch("search", q, { type: "websearch", config: "portuguese" });
  if (excludeIds.length) query = query.not("id", "in", `(${excludeIds.join(",")})`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as Article[];
}

export async function getFeatured(limit = 3): Promise<Article[]> {
  if (isDemoMode()) {
    return (await readLocal())
      .filter((a) => a.status === "published" && a.featured)
      .sort(byPublishedDesc)
      .slice(0, limit);
  }
  const { data, error } = await sb()
    .from("articles")
    .select("*")
    .eq("status", "published")
    .eq("featured", true)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data as Article[];
}

export async function getBySlug(slug: string, includeUnpublished = false): Promise<Article | null> {
  if (isDemoMode()) {
    const a = (await readLocal()).find((x) => x.slug === slug);
    if (!a || (!includeUnpublished && a.status !== "published")) return null;
    return a;
  }
  let query = sb().from("articles").select("*").eq("slug", slug);
  if (!includeUnpublished) query = query.eq("status", "published");
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(error.message);
  return data as Article | null;
}

/** Mais lidas dos últimos `days` dias */
export async function listMostRead(limit = 5, days = 3): Promise<Article[]> {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  if (isDemoMode()) {
    return (await readLocal())
      .filter((a) => a.status === "published" && (a.published_at ?? "") >= since && (a.views ?? 0) > 0)
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, limit);
  }
  const { data, error } = await sb()
    .from("articles")
    .select("*")
    .eq("status", "published")
    .gte("published_at", since)
    .gt("views", 0)
    .order("views", { ascending: false })
    .limit(limit);
  if (error) return []; // antes da migração 002 a coluna não existe
  return data as Article[];
}

/** Notícia urgente mais recente (últimas 12 horas) */
export async function getBreaking(): Promise<Article | null> {
  const since = new Date(Date.now() - 12 * 3600_000).toISOString();
  if (isDemoMode()) {
    return (
      (await readLocal())
        .filter((a) => a.status === "published" && a.breaking && (a.published_at ?? "") >= since)
        .sort(byPublishedDesc)[0] ?? null
    );
  }
  const { data, error } = await sb()
    .from("articles")
    .select("*")
    .eq("status", "published")
    .eq("breaking", true)
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(1);
  if (error) return null;
  return (data?.[0] as Article) ?? null;
}

export async function incrementViews(id: string): Promise<void> {
  if (isDemoMode()) {
    const rows = await readLocal();
    const a = rows.find((x) => x.id === id && x.status === "published");
    if (a) {
      a.views = (a.views ?? 0) + 1;
      await writeLocal(rows);
    }
    return;
  }
  await sb().rpc("increment_views", { p_id: id });
}

// ---------------------------------------------------------------- API do admin

export async function listByStatus(status: ArticleStatus, limit = 100): Promise<Article[]> {
  if (isDemoMode()) {
    const rows = (await readLocal()).filter((a) => a.status === status);
    return status === "pending"
      ? rows.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit)
      : rows.sort(byPublishedDesc).slice(0, limit);
  }
  const { data, error } = await sb()
    .from("articles")
    .select("*")
    .eq("status", status)
    .order(status === "published" ? "published_at" : "created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data as Article[];
}

export async function countByStatus(): Promise<Record<ArticleStatus, number>> {
  const out: Record<ArticleStatus, number> = { pending: 0, published: 0, rejected: 0, correio: 0 };
  if (isDemoMode()) {
    for (const a of await readLocal()) out[a.status]++;
    return out;
  }
  for (const s of Object.keys(out) as ArticleStatus[]) {
    const { count } = await sb()
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", s);
    out[s] = count ?? 0;
  }
  return out;
}

export async function getById(id: string): Promise<Article | null> {
  if (isDemoMode()) return (await readLocal()).find((a) => a.id === id) ?? null;
  const { data, error } = await sb().from("articles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Article | null;
}

export async function createArticle(input: NewArticle): Promise<Article> {
  const row = {
    ...input,
    id: randomUUID(),
    slug: input.slug ?? uniqueSlug(input.title),
    created_at: new Date().toISOString(),
    published_at: input.status === "published" ? new Date().toISOString() : null,
  };
  if (isDemoMode()) {
    const full: Article = { ...row, updated_at: null, views: 0, breaking: false };
    const rows = await readLocal();
    rows.push(full);
    await writeLocal(rows);
    return full;
  }
  const { data, error } = await sb().from("articles").insert(row).select().single();
  if (error) throw new Error(error.message);
  return data as Article;
}

export async function updateArticle(id: string, patch: Partial<Article>): Promise<Article> {
  const current = await getById(id);
  if (!current) throw new Error("Notícia não encontrada");
  const next: Partial<Article> = { ...patch };
  if (patch.status === "published" && !current.published_at) {
    next.published_at = new Date().toISOString();
  }
  if (isDemoMode()) {
    const rows = await readLocal();
    const i = rows.findIndex((a) => a.id === id);
    rows[i] = { ...rows[i], ...next };
    await writeLocal(rows);
    return rows[i];
  }
  const { data, error } = await sb().from("articles").update(next).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data as Article;
}

export async function deleteArticle(id: string): Promise<void> {
  if (isDemoMode()) {
    await writeLocal((await readLocal()).filter((a) => a.id !== id));
    return;
  }
  const { error } = await sb().from("articles").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Quais destes links de origem já existem no banco (para não duplicar) */
export async function existingSourceUrls(urls: string[]): Promise<Set<string>> {
  if (!urls.length) return new Set();
  if (isDemoMode()) {
    const all = new Set((await readLocal()).map((a) => a.source_url));
    return new Set(urls.filter((u) => all.has(u)));
  }
  // Consulta em lotes para a URL da requisição não ficar grande demais
  const found = new Set<string>();
  for (let i = 0; i < urls.length; i += 30) {
    const { data, error } = await sb()
      .from("articles")
      .select("source_url")
      .in("source_url", urls.slice(i, i + 30));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) found.add(r.source_url as string);
  }
  return found;
}

// ---------------------------------------------------------------- fotos (Supabase Storage)

const PHOTO_BUCKET = "fotos";
let bucketReady = false;

/**
 * Guarda a foto no Storage público do Supabase e devolve a URL.
 * Sem Supabase (modo demonstração) devolve null e o site usa o link original.
 */
export async function uploadPhoto(jpg: Buffer, name: string): Promise<string | null> {
  if (isDemoMode()) return null;
  const storage = sb().storage;
  if (!bucketReady) {
    const { error } = await storage.getBucket(PHOTO_BUCKET);
    if (error) {
      const created = await storage.createBucket(PHOTO_BUCKET, {
        public: true,
        fileSizeLimit: "5MB",
        allowedMimeTypes: ["image/jpeg"],
      });
      if (created.error && !/already exists/i.test(created.error.message)) throw new Error(created.error.message);
    }
    bucketReady = true;
  }
  const d = new Date();
  const key = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${name}.jpg`;
  const { error } = await storage.from(PHOTO_BUCKET).upload(key, jpg, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) throw new Error(error.message);
  return storage.from(PHOTO_BUCKET).getPublicUrl(key).data.publicUrl;
}
