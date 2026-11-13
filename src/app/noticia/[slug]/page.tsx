import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBySlug, listMostRead, listPublished } from "@/lib/db";
import { ArticleImage, ArticleRow, CardGrid, CategoryTag, SectionTitle, TimelineRow } from "@/components/ArticleCard";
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
      modifiedTime: a.updated_at ?? a.published_at ?? undefined,
      section: getCategory(a.category)?.name,
      tags: a.tags,
      images: a.image_url ? [{ url: a.image_url, alt: a.title }] : undefined,
    },
    twitter: { card: "summary_large_image", title: a.title, description: a.subtitle },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const a = await getBySlug(slug);
  if (!a) notFound();

  const [related, mostRead, latest] = await Promise.all([
    listPublished({ category: a.category, limit: 4, excludeIds: [a.id] }),
    listMostRead(5),
    listPublished({ limit: 6, excludeIds: [a.id] }),
  ]);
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
    keywords: a.tags.length ? a.tags.join(", ") : undefined,
    inLanguage: "pt-BR",
    isAccessibleForFree: true,
    contentLocation: a.city ? { "@type": "Place", name: `${a.city}, Espírito Santo` } : undefined,
    author: { "@type": "Organization", name: "Redação moqueca.news", url: `${siteUrl()}/sobre#expediente` },
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${siteUrl()}/#org`,
      name: "moqueca.news",
      url: siteUrl(),
      logo: { "@type": "ImageObject", url: `${siteUrl()}/logo.png`, width: 512, height: 512 },
    },
    isBasedOn: a.source_url ?? undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: siteUrl() },
      { "@type": "ListItem", position: 2, name: cat?.name ?? a.category, item: `${siteUrl()}/${a.category}` },
      { "@type": "ListItem", position: 3, name: a.title, item: url },
    ],
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <ViewTracker id={a.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, breadcrumb]).replace(/</g, "\\u003c") }} />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="max-w-3xl w-full mx-auto lg:mx-0">
        <nav className="text-xs text-muted mb-3">
          <Link href="/" className="hover:underline">
            Início
          </Link>{" "}
          / <CategoryTag slug={a.category} />
        </nav>
        <h1 className="headline text-3xl sm:text-5xl font-extrabold leading-tight">{a.title}</h1>
        <p className="text-lg sm:text-xl text-muted mt-4 leading-snug">{a.subtitle}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted mt-5 pb-5 border-b border-line">
          <Link href="/sobre#expediente" rel="author" className="font-semibold text-foreground hover:underline">
            Redação moqueca.news
          </Link>
          {a.city && <span>· {a.city}</span>}
          <span>
            · <time dateTime={a.published_at ?? undefined}>{formatDateTime(a.published_at)}</time>
          </span>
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
          <p className="mt-6 text-xs text-muted">
            Com informações de{" "}
            <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-text">
              {a.source_name ?? "fonte original"}
            </a>
            {a.ai_generated && (
              <>
                {" · "}
                <Link href="/sobre" className="underline hover:text-brand-text">
                  Como produzimos
                </Link>
              </>
            )}
          </p>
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

      {/* coluna lateral (só no computador) */}
      <aside className="hidden lg:block">
        <div className="sticky top-28 space-y-10">
          {mostRead.filter((m) => m.id !== a.id).length > 0 && (
            <div>
              <SectionTitle>Mais lidas</SectionTitle>
              {mostRead
                .filter((m) => m.id !== a.id)
                .slice(0, 4)
                .map((m, i) => (
                  <ArticleRow key={m.id} article={m} index={i} />
                ))}
            </div>
          )}
          {latest.length > 0 && (
            <div className="rounded-xl bg-surface border border-line p-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider mb-1">Últimas</h2>
              <div className="divide-y divide-line">
                {latest.slice(0, 5).map((l) => (
                  <TimelineRow key={l.id} article={l} />
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <SectionTitle href={`/${a.category}`}>Mais em {cat?.name}</SectionTitle>
          <CardGrid articles={related} maxCols={4} />
        </section>
      )}
    </div>
  );
}
