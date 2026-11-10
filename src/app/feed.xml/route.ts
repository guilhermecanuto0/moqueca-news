import { listPublished } from "@/lib/db";
import { getCategory } from "@/lib/types";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const base = siteUrl();
  const items = await listPublished({ limit: 50 });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>moqueca.news</title><link>${base}</link>
<description>Notícias do Espírito Santo e do Brasil</description><language>pt-BR</language>
${items
  .map(
    (a) => `<item><title>${esc(a.title)}</title><link>${base}/noticia/${a.slug}</link><guid>${base}/noticia/${a.slug}</guid><description>${esc(a.subtitle)}</description><category>${esc(getCategory(a.category)?.name ?? "")}</category>${a.published_at ? `<pubDate>${new Date(a.published_at).toUTCString()}</pubDate>` : ""}</item>`,
  )
  .join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
