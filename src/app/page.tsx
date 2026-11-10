import { getFeatured, listMostRead, listPublished } from "@/lib/db";
import { ArticleCard, ArticleRow, HeroCard, SectionTitle } from "@/components/ArticleCard";
import type { Article, CategorySlug } from "@/lib/types";

const ES_CATEGORIES: CategorySlug[] = ["espirito-santo", "grande-vitoria", "interior"];

export default async function Home() {
  const [featured, latest, mostRead] = await Promise.all([getFeatured(3), listPublished({ limit: 40 }), listMostRead(5)]);

  // Manchete + 2 destaques; completa com as mais recentes se faltar destaque
  const top: Article[] = [...featured];
  for (const a of latest) {
    if (top.length >= 3) break;
    if (!top.some((t) => t.id === a.id)) top.push(a);
  }
  const used = new Set(top.map((a) => a.id));
  const rest = latest.filter((a) => !used.has(a.id));
  const capixaba = rest.filter((a) => ES_CATEGORIES.includes(a.category)).slice(0, 6);
  const brasil = rest.filter((a) => ["brasil", "politica", "economia"].includes(a.category)).slice(0, 4);
  const esportesCultura = rest.filter((a) => ["esportes", "cultura"].includes(a.category)).slice(0, 4);
  const [hero, ...sideTop] = top;

  if (!hero) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-24 text-center text-muted">
        Nenhuma notícia publicada ainda. Aprove as primeiras no painel <code>/admin</code>.
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-14">
      {/* Manchetes */}
      <section className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <HeroCard article={hero} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 content-start">
          {sideTop.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      </section>

      <section className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <SectionTitle href="/espirito-santo">Espírito Santo</SectionTitle>
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {capixaba.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </div>
        <aside className="space-y-10">
          {mostRead.length > 0 && (
            <div>
              <SectionTitle>Mais lidas</SectionTitle>
              <div>
                {mostRead.map((a, i) => (
                  <ArticleRow key={a.id} article={a} index={i} />
                ))}
              </div>
            </div>
          )}
          <div>
            <SectionTitle>Últimas</SectionTitle>
            <div>
              {latest.slice(0, 7).map((a) => (
                <ArticleRow key={a.id} article={a} />
              ))}
            </div>
          </div>
        </aside>
      </section>

      {brasil.length > 0 && (
        <section>
          <SectionTitle href="/brasil">Brasil, política e economia</SectionTitle>
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {brasil.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}

      {esportesCultura.length > 0 && (
        <section>
          <SectionTitle href="/esportes">Esportes e cultura</SectionTitle>
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {esportesCultura.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
