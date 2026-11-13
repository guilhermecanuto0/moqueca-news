import type { MetadataRoute } from "next";
import { listPublished } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const articles = await listPublished({ limit: 1000 });
  return [
    { url: base, changeFrequency: "hourly", priority: 1 },
    ...["sobre", "politica-editorial", "contato", "privacidade"].map((p) => ({ url: `${base}/${p}`, priority: 0.3 })),
    ...CATEGORIES.map((c) => ({ url: `${base}/${c.slug}`, changeFrequency: "hourly" as const, priority: 0.8 })),
    ...articles.map((a) => ({ url: `${base}/noticia/${a.slug}`, lastModified: a.published_at ?? undefined, priority: 0.6 })),
  ];
}
