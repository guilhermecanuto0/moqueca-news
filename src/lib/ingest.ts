import "server-only";
import { XMLParser } from "fast-xml-parser";
import { SOURCES, CORREIO_SOURCES, VARGEM_SOURCES, MAX_AGE_HOURS, VARGEM_MAX_AGE_HOURS, imageCredit, interessaAoCorreio, interessaAoVargem, type Source } from "./sources";
import { createArticle, existingSourceUrls } from "./db";
import { rewriteWithAI, aiEnabled } from "./ai";
import { classify } from "./classify";
import { stripHtml } from "./utils";

export interface FeedItem {
  source: Source;
  title: string;
  link: string;
  summary: string;
  contentHtml: string;
  publishedAt: Date | null;
  image: string | null;
  feedCategories: string[];
}

export interface IngestResult {
  created: number;
  published: number;
  discarded: number;
  skipped: number;
  aiEnabled: boolean;
  errors: string[];
}

const UA = "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0; +https://moqueca.news)";
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", cdataPropName: false });

const asArray = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const text = (v: unknown): string =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : v && typeof v === "object" && "#text" in v ? String((v as { "#text": unknown })["#text"]) : "";

async function fetchText(url: string, timeoutMs = 15000): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} em ${url}`);
  return res.text();
}

function firstImg(html: string): string | null {
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m && !/logo|ebc\.(png|gif)|1px/i.test(m[1]) ? m[1] : null;
}

/** Site da Prefeitura de Vargem Alta: a lista de notícias vem em JSON (id, titulo, chamada, conteudo, publicacao, capa) */
async function fetchPrefeituraVargemAlta(source: Source): Promise<FeedItem[]> {
  const BASE = "https://www.vargemalta.es.gov.br/";
  const lista = JSON.parse(await fetchText(source.url)) as Record<string, string | null>[];
  const html = (s: string) =>
    s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");
  const absoluta = (u: string | null | undefined) => (!u || u === "None" ? null : /^https?:/i.test(u) ? u : BASE + u.replace(/^\//, ""));
  const slug = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "-").toLowerCase();
  return lista
    .filter((it) => it.status === "1" && it.id && it.titulo)
    .map((it) => {
      const contentHtml = html(it.conteudo ?? "").replace(/src="\//g, `src="${BASE}`);
      return {
        source,
        title: stripHtml(it.titulo!),
        link: `${BASE}noticia/ler/${it.id}/${slug(it.titulo!)}`,
        summary: stripHtml(it.chamada || contentHtml).slice(0, 600),
        contentHtml,
        // horário de Brasília
        publishedAt: it.publicacao ? new Date(`${it.publicacao.replace(" ", "T")}-03:00`) : null,
        image: absoluta(it.capa) ?? firstImg(contentHtml),
        feedCategories: ["Vargem Alta"],
      };
    });
}

/** Sitemap de notícias do Google: título, data e link (o texto e a foto vêm da página, em fetchArticle) */
async function fetchSitemapNews(source: Source): Promise<FeedItem[]> {
  const xml = parser.parse(await fetchText(source.url));
  return asArray(xml?.urlset?.url).map((u: Record<string, unknown>) => {
    const news = (u["news:news"] ?? {}) as Record<string, unknown>;
    const data = text(news["news:publication_date"]);
    return {
      source,
      title: stripHtml(text(news["news:title"])),
      link: text(u.loc).trim(),
      summary: "",
      contentHtml: "",
      publishedAt: data ? new Date(data) : null,
      image: null,
      feedCategories: asArray(news["news:keywords"]).map(text),
    };
  });
}

export async function fetchFeed(source: Source): Promise<FeedItem[]> {
  if (source.formato === "prefeitura-vargem-alta") return fetchPrefeituraVargemAlta(source);
  if (source.formato === "sitemap-news") return fetchSitemapNews(source);
  const xml = parser.parse(await fetchText(source.url));
  const items = asArray(xml?.rss?.channel?.item);
  return items.map((it: Record<string, unknown>) => {
    const descHtml = text(it.description);
    const contentHtml = text(it["content:encoded"]) || descHtml;
    const enclosure = it.enclosure as Record<string, string> | undefined;
    const media = it["media:content"] as Record<string, string> | undefined;
    const image =
      text(it["imagem-destaque"]) || enclosure?.["@_url"] || media?.["@_url"] || firstImg(contentHtml) || null;
    const pub = text(it.pubDate);
    return {
      source,
      title: stripHtml(text(it.title)),
      link: text(it.link).trim(),
      summary: stripHtml(text(it["atom:subtitle"]) || descHtml).slice(0, 600),
      contentHtml,
      publishedAt: pub ? new Date(pub) : null,
      image: image?.trim() || null,
      feedCategories: asArray(it.category).map(text),
    };
  });
}

const decodeEntities = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?38;/g, "&").replace(/&quot;/g, '"');

/** Foto principal da página (og:image / twitter:image) */
export function pageImage(html: string): string | null {
  const metas = html.match(/<meta[^>]+>/gi) ?? [];
  for (const key of ["og:image", "og:image:url", "twitter:image"]) {
    const tag = metas.find((m) => new RegExp(`(property|name)=["']${key}["']`, "i").test(m));
    const content = tag?.match(/content=["']([^"']+)["']/i)?.[1];
    if (content && /^https?:/i.test(content)) return decodeEntities(content.trim());
  }
  return null;
}

/**
 * Busca o texto da matéria original (só os parágrafos) para a IA ter os fatos completos,
 * e a foto principal quando o RSS não traz uma.
 */
async function fetchArticle(item: FeedItem): Promise<{ text: string; image: string | null }> {
  let html = item.contentHtml;
  let image = item.image ? decodeEntities(item.image) : null;
  if (stripHtml(html).length < 800 || !image) {
    try {
      const page = await fetchText(item.link, 10000);
      image ??= pageImage(page);
      if (stripHtml(html).length < 800) html = page;
    } catch {
      /* segue só com o que veio no RSS */
    }
  }
  const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripHtml(m[1]))
    .filter((p) => p.length > 40);
  const joined = paras.length ? paras.join("\n\n") : stripHtml(html);
  return { text: joined.slice(0, 8000) || item.summary, image };
}

function interleave(groups: FeedItem[][]): FeedItem[] {
  const out: FeedItem[] = [];
  const max = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < max; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
}

/** Notícias com nota abaixo disso vão direto para "Rejeitadas" (dá para resgatar no painel) */
const MIN_RELEVANCE = Number(process.env.INGEST_MIN_RELEVANCE) || 6;

/**
 * Publicação automática: notícia reescrita pela IA e com nota suficiente vai direto ao ar.
 * Rascunho bruto (IA fora do ar) nunca é publicado sozinho. Para voltar à aprovação manual: AUTO_PUBLISH=0.
 */
const AUTO_PUBLISH = process.env.AUTO_PUBLISH !== "0";

/** Fontes locais do Correio do Itabira: quantas notícias novas por rodada (fora a cota do Moqueca). São 8 reels de notícia por dia. */
const CORREIO_MAX_PER_RUN = Number(process.env.CORREIO_MAX_PER_RUN) || 7;
/** Fontes do Vargem Alta Agora: quantas notícias novas de Vargem Alta por rodada (a cidade tem 1 a 3 por dia) */
const VARGEM_MAX_PER_RUN = Number(process.env.VARGEM_MAX_PER_RUN) || 5;

export async function runIngest(maxPerRun = Number(process.env.INGEST_MAX_PER_RUN) || 6): Promise<IngestResult> {
  const result: IngestResult = { created: 0, published: 0, discarded: 0, skipped: 0, aiEnabled: aiEnabled(), errors: [] };
  // Vargem primeiro: são poucas notícias, com chave do Gemini própria; se a rodada estourar os 300 s nas outras fontes
  // (cota da chave principal esgotada deixa tudo lento), Vargem Alta não fica sem coleta
  if (VARGEM_MAX_PER_RUN > 0) await ingestSources(VARGEM_SOURCES, VARGEM_MAX_PER_RUN, result, VARGEM_MAX_AGE_HOURS);
  await ingestSources(SOURCES, maxPerRun, result);
  if (CORREIO_MAX_PER_RUN > 0) await ingestSources(CORREIO_SOURCES, CORREIO_MAX_PER_RUN, result);
  return result;
}

async function ingestSources(sources: Source[], maxPerRun: number, result: IngestResult, maxAgeHours = MAX_AGE_HOURS) {
  const cutoff = Date.now() - maxAgeHours * 3600_000;

  const feeds = await Promise.allSettled(sources.map(fetchFeed));
  const groups: FeedItem[][] = [];
  feeds.forEach((f, i) => {
    if (f.status === "rejected") {
      result.errors.push(`${sources[i].name}: ${(f.reason as Error).message}`);
      return;
    }
    const fresh = f.value
      .filter((it) => it.title && it.link && it.publishedAt && it.publishedAt.getTime() >= cutoff)
      .filter((it) =>
        it.source.local === "vargem"
          ? interessaAoVargem(`${it.title} ${it.summary} ${it.feedCategories.join(" ")} ${stripHtml(it.contentHtml).slice(0, 4000)}`)
          : it.source.formato || it.source.only !== "correio" || interessaAoCorreio(`${it.title} ${it.summary} ${it.feedCategories.join(" ")}`),
      )
      .sort((a, b) => b.publishedAt!.getTime() - a.publishedAt!.getTime());
    result.skipped += f.value.length - fresh.length;
    groups.push(fresh);
  });

  // a mesma matéria pode vir de duas listas do mesmo site (RSS e sitemap): uma vez só
  const vistos = new Set<string>();
  const candidates = interleave(groups).filter((c) => !vistos.has(c.link) && !!vistos.add(c.link));
  const existing = await existingSourceUrls(candidates.map((c) => c.link));
  const todo = candidates.filter((c) => !existing.has(c.link));
  result.skipped += candidates.length - todo.length;

  for (const item of todo.slice(0, maxPerRun)) {
    try {
      const { text: sourceText, image } = await fetchArticle(item);
      const ai = await rewriteWithAI(item, sourceText);
      const base = {
        image_url: image,
        image_credit: image ? imageCredit(item.source.name) : null,
        source_name: item.source.name,
        source_url: item.link,
        featured: false,
      };

      // Fonte só do Correio: sem IA não guarda nada (tenta de novo na próxima rodada)
      if (item.source.only === "correio") {
        if (!ai) continue;
        const body = ai.body_paragraphs.join("\n\n");
        const { category, relevance } = classify({
          ...ai,
          sourceRegion: item.source.region,
          text: `${ai.title}\n${ai.subtitle}\n${body}`,
        });
        await createArticle({
          ...base,
          title: ai.title,
          subtitle: ai.subtitle,
          body,
          category,
          city: ai.city,
          tags: ai.tags,
          // a nota mínima do Moqueca não vale aqui: notícia de bairro de Cachoeiro tem nota baixa para o ES
          status: ai.skip ? "rejected" : "correio",
          ai_generated: true,
          relevance,
        });
        if (ai.skip) result.discarded++;
        else result.created++;
        continue;
      }

      if (ai) {
        const body = ai.body_paragraphs.join("\n\n");
        const { category, relevance } = classify({
          ...ai,
          sourceRegion: item.source.region,
          text: `${ai.title}\n${ai.subtitle}\n${body}`,
        });
        const discard = ai.skip || relevance < MIN_RELEVANCE;
        await createArticle({
          ...base,
          title: ai.title,
          subtitle: ai.subtitle,
          body,
          category,
          city: ai.city,
          tags: ai.tags,
          // Itens irrelevantes (publieditorial, horóscopo...) ou com nota baixa para o ES ficam
          // como "rejeitados" para não serem reprocessados — você ainda pode resgatá-los no painel.
          status: discard ? "rejected" : AUTO_PUBLISH ? "published" : "pending",
          ai_generated: true,
          relevance,
        });
        if (discard) result.discarded++;
        else {
          result.created++;
          if (AUTO_PUBLISH) result.published++;
        }
      } else {
        await createArticle({
          ...base,
          title: item.title,
          subtitle: item.summary.split(/(?<=[.!?])\s/)[0]?.slice(0, 220) ?? "",
          body: `${item.summary}\n\n[RASCUNHO BRUTO — reescreva com suas palavras antes de publicar. Fonte: ${item.source.name}]`,
          category: item.source.region === "es" ? "espirito-santo" : "brasil",
          city: null,
          tags: item.feedCategories.slice(0, 4),
          status: "pending",
          ai_generated: false,
          relevance: null,
        });
        result.created++;
      }
    } catch (e) {
      result.errors.push(`${item.source.name} — ${item.title.slice(0, 50)}: ${(e as Error).message}`);
    }
  }
}
