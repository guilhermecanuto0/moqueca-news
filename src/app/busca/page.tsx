import type { Metadata } from "next";
import { listPublished } from "@/lib/db";
import { ArticleListItem } from "@/components/ArticleCard";

export const metadata: Metadata = { title: "Busca", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  const rows = q ? await listPublished({ q, limit: 30 }) : [];
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <form action="/busca" className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="O que você procura?"
          className="flex-1 h-12 rounded-lg border border-line bg-surface px-4 outline-none focus:border-brand"
        />
        <button className="h-12 px-6 rounded-lg bg-brand text-white font-semibold hover:bg-brand-dark">Buscar</button>
      </form>
      {q && (
        <p className="text-sm text-muted mt-6">
          {rows.length} resultado{rows.length === 1 ? "" : "s"} para <strong>“{q}”</strong>
        </p>
      )}
      <div>
        {rows.map((a) => (
          <ArticleListItem key={a.id} article={a} />
        ))}
      </div>
    </div>
  );
}
