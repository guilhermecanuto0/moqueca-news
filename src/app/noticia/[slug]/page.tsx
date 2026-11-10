import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBySlug, listPublished } from "@/lib/db";
import { ArticleCard, ArticleImage, CategoryTag, SectionTitle } from "@/components/ArticleCard";
import { formatDateTime, paragraphs, readingMinutes, siteUrl, timeAgo } from "@/lib/utils";
import { ShareButtons, ViewTracker } from "@/components/ShareButtons";
import { getCategory } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await getBySlug(slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.subtitle,
    alternates: { canonical: `/noticia/${a.slug}` },
    openGraph: {
      title: a.title,
      description: a.subtitle,
      type: "article",
      publishedTime: a.published_at ?? undefined,
      images: a.image_url ? [a.image_url] : undefined,
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const a = await getBySlug(slug);
  if (!a) notFound();

  const related = await listPublished({ category: a.category, limit: 3, excludeIds: [a.id] });
  const cat = getCategory(a.category);
  const url = `${siteUrl()}/noticia/${a.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title,
    description: a.subtitle,
    datePublished: a.published_at,
    dateModified: a.updated_at ?? a.published_at,
    image: a.image_url ? [a.image_url] : undefined,
    articleSection: cat?.name,
    publisher: { "@type": "Organization", name: "moqueca.news", url: siteUrl() },
    mainEntityOfPage: `${siteUrl()}/noticia/${a.slug}`,
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <ViewTracker id={a.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="max-w-3xl mx-auto">
        <nav className="text-xs text-muted mb-3">
          <Link href="/" className="hover:underline">
            Início
          </Link>{" "}
          / <CategoryTag slug={a.category} />
        </nav>
        <h1 className="headline text-3xl sm:text-5xl font-extrabold leading-tight">{a.title}</h1>
        <p className="text-lg sm:text-xl text-muted mt-4 leading-snug">{a.subtitle}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted mt-5 pb-5 border-b border-line">
          <span className="font-semibold text-foreground">Redação moqueca.news</span>
          {a.city && <span>· {a.city}</span>}
          <span>· {formatDateTime(a.published_at)}</span>
          {a.updated_at && <span>· Atualizado {timeAgo(a.updated_at)}</span>}
          <span>· {readingMinutes(a.body)} min de leitura</span>
        </div>
        <div className="mt-4">
          <ShareButtons url={url} title={a.title} />
        </div>

        <figure className="my-6">
          <div className="aspect-[16/9] rounded-lg overflow-hidden">
            <ArticleImage article={a} />
          </div>
          {a.image_credit && <figcaption className="text-xs text-muted mt-2">{a.image_credit}</figcaption>}
        </figure>

        <div className="article-body">
          {paragraphs(a.body).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        {a.source_url && (
          <aside className="mt-8 rounded-lg border border-line bg-surface p-4 text-sm">
            <span className="text-muted">Com informações de </span>
            <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-text hover:underline">
              {a.source_name ?? "fonte original"}
            </a>
            {a.ai_generated && (
              <p className="text-xs text-muted mt-1">Texto produzido com apoio de IA e revisado pela redação.</p>
            )}
          </aside>
        )}

        <div className="mt-8 pt-6 border-t border-line">
          <ShareButtons url={url} title={a.title} />
        </div>

        {a.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-6">
            {a.tags.map((t) => (
              <Link
                key={t}
                href={`/busca?q=${encodeURIComponent(t)}`}
                className="text-xs bg-surface border border-line rounded-full px-3 py-1 hover:border-brand hover:text-brand-text"
              >
                {t}
              </Link>
            ))}
          </div>
        )}
      </article>

      {related.length > 0 && (
        <section className="mt-16">
          <SectionTitle href={`/${a.category}`}>Mais em {cat?.name}</SectionTitle>
          <div className="grid gap-6 sm:grid-cols-3">
            {related.map((r) => (
              <ArticleCard key={r.id} article={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
