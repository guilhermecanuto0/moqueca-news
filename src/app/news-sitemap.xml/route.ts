import { listPublished } from "@/lib/db";
import { siteUrl } from "@/lib/utils";

// Sitemap no padrão do Google Notícias: só matérias das últimas 48 horas
export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const base = siteUrl();
  const since = Date.now() - 48 * 3600_000;
  const items = (await listPublished({ limit: 1000 })).filter(
    (a) => a.published_at && new Date(a.published_at).getTime() >= since,
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items
  .map(
    (a) => `<url><loc>${base}/noticia/${a.slug}</loc><news:news><news:publication><news:name>moqueca.news</news:name><news:language>pt</news:language></news:publication><news:publication_date>${a.published_at}</news:publication_date><news:title>${esc(a.title)}</news:title></news:news></url>`,
  )
  .join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
