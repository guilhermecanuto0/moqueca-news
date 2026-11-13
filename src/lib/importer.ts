import "server-only";
import { lookup } from "dns/promises";
import { isIP } from "net";
import sharp from "sharp";
import { stripHtml } from "./utils";

/**
 * Importação manual: a redação cola o link de uma notícia de qualquer portal.
 * Aqui ficam a leitura da página (título, texto, site) e, principalmente, a escolha da foto:
 * juntamos todas as candidatas que a página declara, baixamos cada uma de verdade
 * e descartamos logos, ícones, miniaturas e imagens quebradas antes de sugerir.
 */

// identificação honesta do robô (a mesma da coleta automática); se um site bloquear, a redação cola o texto à mão
const UA = "Mozilla/5.0 (compatible; MoquecaNewsBot/1.0; +https://moqueca.news)";

/** O site recusou a leitura automática (paywall/antirrobô): o painel oferece colar o texto */
export class BlockedError extends Error {}

export interface ImageCandidate {
  url: string;
  width: number;
  height: number;
  origin: string; // de onde veio: "og:image", "JSON-LD", "matéria"...
  hash?: string; // "impressão digital" 8×8 para achar a mesma foto em tamanhos/cortes diferentes
}

export interface LinkPreview {
  url: string; // depois de redirecionamentos
  title: string;
  subtitle: string;
  siteName: string;
  publishedAt: string | null;
  text: string;
  images: ImageCandidate[];
  warnings: string[];
}

// ---------------------------------------------------------------- segurança (o servidor busca URLs digitadas)
function privateIp(ip: string) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v === "::";
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new Error("Link inválido");
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error("O link precisa começar com http:// ou https://");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Endereço não permitido");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(privateIp)) throw new Error("Endereço não permitido");
  return u;
}

/** fetch que confere cada redirecionamento (nada de cair em endereço interno) */
async function safeFetch(raw: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  let url = (await assertPublicUrl(raw)).toString();
  for (let hop = 0; hop < 5; hop++) {
    const res = await fetch(url, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(init.timeoutMs ?? 15000),
      cache: "no-store",
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      url = (await assertPublicUrl(new URL(loc, url).toString())).toString();
      continue;
    }
    Object.defineProperty(res, "finalUrl", { value: url });
    return res;
  }
  throw new Error("Redirecionamentos demais");
}

// ---------------------------------------------------------------- leitura do HTML
async function decodeHtml(res: Response): Promise<string> {
  const buf = new Uint8Array(await res.arrayBuffer());
  const header = res.headers.get("content-type") ?? "";
  let charset = header.match(/charset=([\w-]+)/i)?.[1];
  if (!charset) {
    const head = new TextDecoder("latin1").decode(buf.slice(0, 4096));
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  }
  try {
    return new TextDecoder((charset || "utf-8").toLowerCase()).decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#0?38;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

function metaContent(html: string, ...keys: string[]): string | null {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const key of keys) {
    for (const tag of metas) {
      if (!new RegExp(`(?:property|name|itemprop)\\s*=\\s*["']${key.replace(/[:.]/g, "\\$&")}["']`, "i").test(tag)) continue;
      const c = tag.match(/content\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/content\s*=\s*'([^']*)'/i)?.[1];
      if (c?.trim()) return decode(c);
    }
  }
  return null;
}

/** Todos os objetos JSON-LD da página, achatando @graph e listas */
function jsonLd(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      out.push(v as Record<string, unknown>);
      const g = (v as Record<string, unknown>)["@graph"];
      if (g) walk(g);
    }
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1].trim()));
    } catch {
      /* JSON-LD malformado: ignora */
    }
  }
  return out;
}

const isArticleType = (o: Record<string, unknown>) =>
  [o["@type"]].flat().some((t) => typeof t === "string" && /Article|Posting|Report/i.test(t));

function ldImages(v: unknown): string[] {
  if (!v) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(ldImages);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return ldImages(o.url ?? o.contentUrl ?? o["@id"]);
  }
  return [];
}

/** Maior imagem de um srcset ("a.jpg 320w, b.jpg 1200w") */
function largestFromSrcset(srcset: string): string | null {
  let best: { u: string; w: number } | null = null;
  for (const part of srcset.split(/,\s+(?=\S)/)) {
    const [u, d] = part.trim().split(/\s+/);
    if (!u) continue;
    const w = d ? parseFloat(d) * (d.endsWith("x") ? 1000 : 1) : 1;
    if (!best || w > best.w) best = { u, w };
  }
  return best?.u ?? null;
}

/** Recorte do HTML onde está a matéria (para não pegar fotos da barra lateral ou do rodapé) */
function articleRegion(html: string): string {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, (m) => m.replace(/<\/?noscript[^>]*>/gi, "")) // lazy-load costuma pôr a <img> real aqui
    .replace(/<(nav|footer|aside|header)\b[\s\S]*?<\/\1>/gi, " ");
  // a página pode ter vários <article> (cards de "leia também"): fica o de mais texto
  const blocks = [...cleaned.matchAll(/<(article|main)\b[\s\S]*?<\/\1>/gi)].map((m) => m[0]);
  const best = blocks.sort((a, b) => stripHtml(b).length - stripHtml(a).length)[0];
  return best && stripHtml(best).length > 800 ? best : cleaned;
}

// imagens que não são foto de notícia: logos, ícones, imagem padrão de compartilhamento do site…
const JUNK = /logo|icon|favicon|sprite|avatar|placeholder|default[-_.]|blank|spacer|pixel|1x1|\/ads?\/|doubleclick|gravatar|emoji|badge|selo[-_.]|whatsapp|share[-_]|compartilhamento|_layout\/|loading\.|lazy[-_.]?(load|placeholder)|data:image/i;

/** Variações maiores de miniaturas conhecidas (WordPress "-300x200.jpg", "?w=300") */
function upgrades(u: string): string[] {
  const out: string[] = [];
  const wp = u.replace(/-\d{2,4}x\d{2,4}(?=\.(jpe?g|png|webp)(\?|$))/i, "");
  if (wp !== u) out.push(wp);
  try {
    const url = new URL(u);
    let changed = false;
    for (const k of ["w", "width", "resize", "h", "height", "fit", "crop"]) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    if (changed) out.push(url.toString());
  } catch {
    /* ignora */
  }
  return out;
}

function collectImages(html: string, region: string, base: string, ld: Record<string, unknown>[]) {
  const found: { url: string; origin: string }[] = [];
  const push = (u: string | null | undefined, origin: string) => {
    if (!u) return;
    try {
      const abs = new URL(decode(u), base).toString();
      if (!/^https?:/i.test(abs) || /\.svg(\?|$)/i.test(abs)) return;
      if (!found.some((f) => f.url === abs)) found.push({ url: abs, origin });
    } catch {
      /* URL inválida */
    }
  };

  // 1) o que a página declara como foto principal
  push(metaContent(html, "og:image:secure_url", "og:image:url", "og:image"), "og:image");
  for (const o of ld.filter(isArticleType)) for (const u of ldImages(o.image ?? o.thumbnailUrl)) push(u, "JSON-LD");
  push(metaContent(html, "twitter:image", "twitter:image:src"), "twitter:image");
  push(html.match(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)/i)?.[1], "image_src");

  // 2) fotos dentro da matéria (figure/img, com lazy-load e srcset)
  for (const m of region.matchAll(/<(img|source)\b[^>]*>/gi)) {
    const tag = m[0];
    const attr = (n: string) => tag.match(new RegExp(`\\s${n}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
    const srcset = attr("data-srcset") || attr("srcset") || attr("data-lazy-srcset");
    const src =
      (srcset && largestFromSrcset(srcset)) || attr("data-src") || attr("data-lazy-src") || attr("data-original") || attr("data-full-url") || attr("src");
    if (!src || JUNK.test(src)) continue;
    const w = Number(attr("width") || 0);
    if (w && w < 300) continue;
    push(src, "matéria");
    if (found.length > 14) break;
  }

  // 3) versões maiores das miniaturas
  for (const f of [...found]) for (const u of upgrades(f.url)) push(u, f.origin);
  return found.filter((f) => !JUNK.test(new URL(f.url).pathname));
}

/** Baixa a imagem de verdade e mede: descarta o que não serve como foto de capa */
async function probe(url: string, referer: string): Promise<{ width: number; height: number; hash: string } | null> {
  try {
    const res = await safeFetch(url, { headers: { "User-Agent": UA, Referer: referer, Accept: "image/avif,image/webp,image/*,*/*;q=0.8" }, timeoutMs: 10000 });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type && !/^image\//i.test(type) && !/octet-stream/i.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 8000 || buf.length > 25_000_000) return null; // ícones pesam poucos KB
    const meta = await sharp(buf).metadata();
    const width = meta.autoOrient?.width ?? meta.width ?? 0;
    const height = meta.autoOrient?.height ?? meta.height ?? 0;
    if (width < 500 || height < 280) return null;
    const ratio = width / height;
    if (ratio > 2.6 || ratio < 0.5) return null; // faixas e banners
    // média 8×8 em tons de cinza: fotos iguais em tamanhos diferentes dão quase o mesmo resultado
    const px = await sharp(buf).rotate().resize(8, 8, { fit: "fill" }).grayscale().raw().toBuffer();
    const avg = px.reduce((a, b) => a + b, 0) / px.length;
    const hash = [...px].map((v) => (v > avg ? "1" : "0")).join("");
    return { width, height, hash };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- texto
const BOILER =
  /^(leia (também|mais)|veja (também|mais)|siga|clique|compartilh|assine|publicidade|newsletter|receba|baixe o app|copyright|©|todos os direitos|foto:|crédito|publicado em|atualizado em|notou alguma|envie sua|você tem \d+ acessos|assinantes podem|qualquer pessoa que não é assinante|já é assinante)/i;

function extractText(region: string, ld: Record<string, unknown>[]): string {
  const body = ld.filter(isArticleType).map((o) => o.articleBody).find((b): b is string => typeof b === "string" && b.length > 400);
  const paras = [...region.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => decode(stripHtml(m[1])))
    .filter((p) => p.length > 40 && !BOILER.test(p));
  let fromHtml = [...new Set(paras)].join("\n\n");
  // portais que montam o texto em <div> em vez de <p>: pega os blocos com cara de parágrafo
  if (fromHtml.length < 800) {
    const blocks = region
      .split(/<\/?(?:div|p|li|h[1-6]|blockquote|section|figure|figcaption|td)\b[^>]*>/i)
      .map((b) => decode(stripHtml(b)).replace(/\s+/g, " ").trim())
      .filter((b) => b.length > 60 && /[.!?…"”]$/.test(b) && !BOILER.test(b));
    const joined = [...new Set(blocks)].join("\n\n");
    if (joined.length > fromHtml.length) fromHtml = joined;
  }
  const best = body && body.length > fromHtml.length * 0.8 ? decode(stripHtml(body)) : fromHtml;
  return best.slice(0, 9000);
}

export function niceHost(u: URL) {
  const h = u.hostname.replace(/^(www|m|amp)\./, "");
  const name = h.split(".")[0];
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// ---------------------------------------------------------------- API
export async function previewLink(raw: string): Promise<LinkPreview> {
  const res = await safeFetch(raw, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "pt-BR,pt;q=0.9" },
  });
  if ([401, 402, 403, 429, 451].includes(res.status))
    throw new BlockedError(`O site recusou a leitura automática (erro ${res.status}).`);
  if (!res.ok) throw new Error(`O site respondeu com erro ${res.status}`);
  if (!/html/i.test(res.headers.get("content-type") ?? "html")) throw new Error("O link não é uma página de notícia");
  const finalUrl = (res as Response & { finalUrl?: string }).finalUrl ?? raw;
  const html = await decodeHtml(res);
  const u = new URL(finalUrl);
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
  const ld = jsonLd(html);
  const art = ld.find(isArticleType);
  const region = articleRegion(html);

  const publisher = art?.publisher as Record<string, unknown> | undefined;
  const title =
    metaContent(html, "og:title", "twitter:title") ||
    (typeof art?.headline === "string" ? decode(art.headline) : "") ||
    decode(stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""));
  const siteName =
    metaContent(html, "og:site_name", "application-name") || (typeof publisher?.name === "string" ? publisher.name : "") || niceHost(u);
  const subtitle = metaContent(html, "og:description", "description", "twitter:description") || "";
  const publishedAt =
    metaContent(html, "article:published_time", "datePublished", "pubdate") || (typeof art?.datePublished === "string" ? art.datePublished : null);
  const text = extractText(region, ld);

  // mede até 10 candidatas em paralelo e ordena: as declaradas pela página primeiro, depois a maior
  const all = collectImages(html, region, finalUrl, ld).slice(0, 12);
  const measured = await Promise.all(all.map(async (c) => ({ ...c, size: await probe(c.url, finalUrl) })));
  const rank = (o: string) => ({ "og:image": 0, "JSON-LD": 1, "twitter:image": 2, image_src: 3 })[o] ?? 4;
  const images: ImageCandidate[] = [];
  for (const m of measured
    .filter((m) => m.size)
    .sort((a, b) => rank(a.origin) - rank(b.origin) || b.size!.width - a.size!.width)) {
    // mesma foto em outro tamanho/corte (mesmo arquivo ou mesma "impressão digital"): fica só a maior
    const twin = images.findIndex((i) => samePath(i.url, m.url) || hamming(i.hash!, m.size!.hash) <= 6);
    if (twin >= 0) {
      if (m.size!.width * m.size!.height > images[twin].width * images[twin].height)
        images[twin] = { url: m.url, ...m.size!, origin: images[twin].origin };
      continue;
    }
    images.push({ url: m.url, ...m.size!, origin: m.origin });
  }

  const warnings: string[] = [];
  if (text.length < 600)
    warnings.push(
      `Só consegui ler ${text.length} caracteres da matéria. Ela pode estar atrás de paywall ou ser carregada por JavaScript; a IA vai escrever com pouca informação.`,
    );
  if (!images.length) warnings.push("Não achei nenhuma foto boa nesta página. Cole o link de uma imagem abaixo ou importe sem foto.");

  return {
    url: canonical && /^https?:/.test(canonical) ? new URL(canonical, finalUrl).toString() : finalUrl,
    title: title.slice(0, 300),
    subtitle: subtitle.slice(0, 400),
    siteName: decode(siteName).slice(0, 80),
    publishedAt,
    text,
    images: images.slice(0, 8),
    warnings,
  };
}

function samePath(a: string, b: string) {
  try {
    const p = (u: string) => new URL(u).host + new URL(u).pathname.replace(/-\d{2,4}x\d{2,4}(?=\.\w+$)/, "");
    // só quando o caminho termina num arquivo de imagem (proxies como /api/images/proxy?src=… servem várias fotos)
    return /\.(jpe?g|png|webp|avif|gif)$/i.test(new URL(a).pathname) && p(a) === p(b);
  } catch {
    return false;
  }
}

function hamming(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/**
 * Baixa a foto escolhida e devolve um JPEG pronto para hospedar no nosso Storage:
 * até 1600px de largura, orientação corrigida, sem metadados. Assim a foto não some
 * se o portal bloquear "hotlink" ou apagar a imagem depois.
 */
export async function downloadPhoto(url: string, referer: string): Promise<Buffer> {
  const res = await safeFetch(url, { headers: { "User-Agent": UA, Referer: referer, Accept: "image/*" }, timeoutMs: 15000 });
  if (!res.ok) throw new Error(`a imagem respondeu ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}
