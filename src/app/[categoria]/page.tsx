import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listPublished } from "@/lib/db";
import { ArticleListItem } from "@/components/ArticleCard";
import { getCategory, type CategorySlug } from "@/lib/types";

type Props = { params: Promise<{ categoria: string }>; searchParams: Promise<{ pagina?: string }> };

const PER_PAGE = 15;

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
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="headline text-4xl font-extrabold pb-3 border-b-4" style={{ borderColor: c.color }}>
        {c.name}
      </h1>
      {rows.length === 0 && <p className="text-muted py-16 text-center">Nenhuma notícia nesta editoria ainda.</p>}
      <div>
        {rows.slice(0, PER_PAGE).map((a) => (
          <ArticleListItem key={a.id} article={a} />
        ))}
      </div>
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
