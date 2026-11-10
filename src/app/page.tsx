import { getFeatured, listMostRead, listPublished } from "@/lib/db";
import { ArticleRow, CardGrid, CompactCard, HeroCard, SectionTitle, TimelineRow } from "@/components/ArticleCard";
import type { Article, CategorySlug } from "@/lib/types";

const ES: CategorySlug[] = ["espirito-santo", "grande-vitoria", "interior"];
const NACIONAL: CategorySlug[] = ["brasil", "politica", "economia"];
const VARIEDADES: CategorySlug[] = ["esportes", "cultura"];

export default async function Home() {
  const [featured, latest, mostRead] = await Promise.all([
    getFeatured(5),
    listPublished({ limit: 60 }),
    listMostRead(5),
  ]);

  // cada notícia aparece uma única vez na capa (exceto no ranking "Mais lidas")
  const used = new Set<string>();
  const take = (pool: Article[], n: number, filter: (a: Article) => boolean = () => true) => {
    const out: Article[] = [];
    for (const a of pool) {
      if (out.length >= n) break;
      if (!used.has(a.id) && filter(a)) {
        out.push(a);
        used.add(a.id);
      }
    }
    return out;
  };

  const [hero] = take([...featured, ...latest], 1);
  if (!hero) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-24 text-center text-muted">
        Nenhuma notícia publicada ainda. Aprove as primeiras no painel <code>/admin</code>.
      </div>
    );
  }
  const subs = take([...featured, ...latest], 4);
  // a seção do ES escolhe antes da linha do tempo, para não ficar sem notícias capixabas
  const capixaba = take(latest, 6, (a) => ES.includes(a.category));
  const timeline = take(latest, 8);
  const nacional = take(latest, 8, (a) => NACIONAL.includes(a.category));
  const variedades = take(latest, 8, (a) => VARIEDADES.includes(a.category));

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-12">
      {/* primeira dobra: manchete + subdestaques + linha do tempo */}
      <section className="grid gap-6 lg:gap-8 md:grid-cols-2 lg:grid-cols-12">
        <div className="md:col-span-2 lg:col-span-6">
          <HeroCard article={hero} />
        </div>
        {subs.length > 0 && (
          <div className="lg:col-span-3 flex flex-col divide-y divide-line [&>*]:py-4 [&>*:first-child]:pt-0">
            {subs.map((a) => (
              <CompactCard key={a.id} article={a} />
            ))}
          </div>
        )}
        {timeline.length > 0 && (
          <aside className="lg:col-span-3 rounded-xl bg-surface border border-line p-4 h-fit">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider mb-1">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 animate-ping" />
                <span className="relative inline-flex size-2.5 rounded-full bg-brand" />
              </span>
              Últimas
            </h2>
            <div className="divide-y divide-line">
              {timeline.map((a) => (
                <TimelineRow key={a.id} article={a} />
              ))}
            </div>
          </aside>
        )}
      </section>

      {(capixaba.length > 0 || mostRead.length > 0) && (
        <section className={`grid gap-10 ${mostRead.length ? "lg:grid-cols-[1fr_300px]" : ""}`}>
          {capixaba.length > 0 && (
            <div>
              <SectionTitle href="/espirito-santo">Espírito Santo</SectionTitle>
              <CardGrid articles={capixaba} maxCols={mostRead.length ? 3 : 4} />
            </div>
          )}
          {mostRead.length > 0 && (
            <aside className="lg:sticky lg:top-28 h-fit">
              <SectionTitle>Mais lidas</SectionTitle>
              {mostRead.map((a, i) => (
                <ArticleRow key={a.id} article={a} index={i} />
              ))}
            </aside>
          )}
        </section>
      )}

      {nacional.length > 0 && (
        <section>
          <SectionTitle href="/brasil">Brasil, política e economia</SectionTitle>
          <CardGrid articles={nacional} maxCols={4} />
        </section>
      )}

      {variedades.length > 0 && (
        <section>
          <SectionTitle href="/esportes">Esportes e cultura</SectionTitle>
          <CardGrid articles={variedades} maxCols={4} />
        </section>
      )}
    </div>
  );
}
