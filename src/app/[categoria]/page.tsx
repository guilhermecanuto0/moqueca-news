import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listPublished } from "@/lib/db";
import { ArticleListItem, CardGrid, HeroCard } from "@/components/ArticleCard";
import { getCategory, type CategorySlug } from "@/lib/types";

type Props = { params: Promise<{ categoria: string }>; searchParams: Promise<{ pagina?: string }> };

const PER_PAGE = 13;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categoria } = await params;
  const c = getCategory(categoria);
  if (!c) return {};
  return { title: c.name, description: `Últimas notícias de ${c.name} no moqueca.news.` };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { categoria } = await params;
  const c = getCategory(categoria);
  if (!c) notFound();
  const page = Math.max(1, Number((await searchParams).pagina) || 1);
  const rows = await listPublished({
    category: c.slug as CategorySlug,
    limit: PER_PAGE + 1,
    offset: (page - 1) * PER_PAGE,
  });
  const hasNext = rows.length > PER_PAGE;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 pb-3 mb-8 border-b-4" style={{ borderColor: c.color }}>
        <span className="size-3.5 rounded-full" style={{ background: c.color }} aria-hidden="true" />
        <h1 className="headline text-4xl font-extrabold">{c.name}</h1>
      </div>
      {rows.length === 0 && <p className="text-muted py-16 text-center">Nenhuma notícia nesta editoria ainda.</p>}
      {page === 1 && rows[0] ? (
        <>
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] mb-12">
            <HeroCard article={rows[0]} />
            <div className="hidden lg:block">
              {rows.slice(1, 4).map((a) => (
                <ArticleListItem key={a.id} article={a} />
              ))}
            </div>
          </div>
          <div className="lg:hidden mb-10">
            <CardGrid articles={rows.slice(1, 4)} maxCols={3} />
          </div>
          <CardGrid articles={rows.slice(4, PER_PAGE)} maxCols={3} />
        </>
      ) : (
        <CardGrid articles={rows.slice(0, PER_PAGE)} maxCols={3} />
      )}
      <div className="flex justify-between mt-8 text-sm font-semibold">
        {page > 1 ? (
          <Link href={`/${c.slug}?pagina=${page - 1}`} className="text-brand-text hover:underline">
            ← Mais recentes
          </Link>
        ) : (
          <span />
        )}
        {hasNext && (
          <Link href={`/${c.slug}?pagina=${page + 1}`} className="text-brand-text hover:underline">
            Mais antigas →
          </Link>
        )}
      </div>
    </div>
  );
}
