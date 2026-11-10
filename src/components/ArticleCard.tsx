import Link from "next/link";
import type { Article } from "@/lib/types";
import { getCategory } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export function CategoryTag({ slug, className = "" }: { slug: string; className?: string }) {
  const c = getCategory(slug);
  if (!c) return null;
  return (
    <Link
      href={`/${c.slug}`}
      className={`text-[11px] font-bold uppercase tracking-wider hover:underline dark:brightness-150 ${className}`}
      style={{ color: c.color }}
    >
      {c.name}
    </Link>
  );
}

export function ArticleImage({ article, className = "" }: { article: Article; className?: string }) {
  const c = getCategory(article.category);
  if (article.image_url) {
    return (
      <div className="skeleton w-full h-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={article.image_url}
          alt=""
          referrerPolicy="no-referrer"
          className={`object-cover w-full h-full ${className}`}
          loading="lazy"
        />
      </div>
    );
  }
  const color = c?.color ?? "#ec3f97";
  return (
    <div
      className={`w-full h-full relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${color} 0%, ${color}dd 45%, #40c3d6 120%)` }}
      aria-hidden="true"
    >
      <svg className="absolute inset-x-0 bottom-0 w-full opacity-25" viewBox="0 0 400 80" preserveAspectRatio="none">
        <path d="M0 40 Q50 15 100 40 T200 40 T300 40 T400 40 V80 H0Z" fill="white" />
        <path d="M0 55 Q50 35 100 55 T200 55 T300 55 T400 55 V80 H0Z" fill="white" />
      </svg>
      <span className="absolute left-3 top-2.5 text-white/85 text-[10px] font-bold uppercase tracking-widest">{c?.name}</span>
    </div>
  );
}

function Meta({ article, className = "" }: { article: Article; className?: string }) {
  return (
    <p className={`text-xs text-muted mt-1.5 ${className}`}>
      {article.city ? `${article.city} · ` : ""}
      {timeAgo(article.published_at)}
    </p>
  );
}

const href = (a: Article) => `/noticia/${a.slug}`;

/** Manchete principal */
export function HeroCard({ article }: { article: Article }) {
  return (
    <article className="group">
      <Link href={href(article)} className="block aspect-[16/10] rounded-lg overflow-hidden">
        <ArticleImage article={article} className="group-hover:scale-[1.02] transition-transform duration-500" />
      </Link>
      <div className="mt-3.5">
        <CategoryTag slug={article.category} />
        <Link href={href(article)}>
          <h2 className="headline text-[26px] sm:text-4xl font-extrabold leading-[1.15] mt-1 group-hover:text-brand-text transition-colors">
            {article.title}
          </h2>
        </Link>
        <p className="text-muted mt-2 text-base sm:text-lg leading-snug">{article.subtitle}</p>
        <Meta article={article} />
      </div>
    </article>
  );
}

/**
 * Card padrão: no celular vira linha compacta (foto pequena à esquerda);
 * a partir do tablet, foto em cima e título embaixo.
 */
export function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="group grid grid-cols-[112px_1fr] gap-3 sm:block">
      <Link href={href(article)} className="block aspect-[4/3] sm:aspect-[16/10] rounded-md overflow-hidden">
        <ArticleImage article={article} className="group-hover:scale-[1.03] transition-transform duration-500" />
      </Link>
      <div className="sm:mt-3 min-w-0">
        <CategoryTag slug={article.category} />
        <Link href={href(article)}>
          <h3 className="headline text-[17px] sm:text-lg font-bold leading-snug mt-0.5 group-hover:text-brand-text transition-colors line-clamp-4">
            {article.title}
          </h3>
        </Link>
        <Meta article={article} />
      </div>
    </article>
  );
}

/** Sempre horizontal, menor (subdestaques da capa) */
export function CompactCard({ article }: { article: Article }) {
  return (
    <article className="group grid grid-cols-[96px_1fr] gap-3">
      <Link href={href(article)} className="block aspect-[4/3] rounded-md overflow-hidden">
        <ArticleImage article={article} />
      </Link>
      <div className="min-w-0">
        <CategoryTag slug={article.category} />
        <Link href={href(article)}>
          <h3 className="headline text-[16px] font-bold leading-snug mt-0.5 group-hover:text-brand-text transition-colors line-clamp-3">
            {article.title}
          </h3>
        </Link>
      </div>
    </article>
  );
}

/** Linha só com texto; com `index` vira ranking (Mais lidas) */
export function ArticleRow({ article, index }: { article: Article; index?: number }) {
  return (
    <article className="flex gap-3 py-3 border-b border-line last:border-0 group">
      {index !== undefined && (
        <span className="headline text-3xl font-extrabold text-brand/40 leading-none w-7 shrink-0">{index + 1}</span>
      )}
      <div className="min-w-0">
        <CategoryTag slug={article.category} />
        <Link href={href(article)}>
          <h3 className="font-semibold leading-snug group-hover:text-brand-text transition-colors">{article.title}</h3>
        </Link>
        <p className="text-xs text-muted mt-1">{timeAgo(article.published_at)}</p>
      </div>
    </article>
  );
}

/** Linha do tempo com horário (bloco "Últimas") */
export function TimelineRow({ article }: { article: Article }) {
  const time = article.published_at
    ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(
        new Date(article.published_at),
      )
    : "";
  return (
    <article className="relative pl-14 py-2.5 group">
      <span className="absolute left-0 top-3 text-xs font-bold text-sea-dark tabular-nums">{time}</span>
      <span className="absolute left-[44px] top-[18px] size-1.5 rounded-full bg-brand" aria-hidden="true" />
      <Link href={href(article)}>
        <h3 className="text-[15px] font-semibold leading-snug group-hover:text-brand-text transition-colors line-clamp-3">
          {article.title}
        </h3>
      </Link>
    </article>
  );
}

/** Item de lista horizontal (busca) */
export function ArticleListItem({ article }: { article: Article }) {
  return (
    <article className="grid grid-cols-[112px_1fr] sm:grid-cols-[220px_1fr] gap-4 py-5 border-b border-line group">
      <Link href={href(article)} className="block aspect-[4/3] rounded-md overflow-hidden">
        <ArticleImage article={article} />
      </Link>
      <div className="min-w-0">
        <CategoryTag slug={article.category} />
        <Link href={href(article)}>
          <h2 className="headline text-lg sm:text-xl font-bold leading-snug group-hover:text-brand-text transition-colors">
            {article.title}
          </h2>
        </Link>
        <p className="text-muted text-sm mt-1 hidden sm:block">{article.subtitle}</p>
        <Meta article={article} />
      </div>
    </article>
  );
}

export function SectionTitle({ children, href: link }: { children: React.ReactNode; href?: string }) {
  return (
    <div className="flex items-end justify-between border-b-2 border-sea mb-5 pb-1.5">
      <h2 className="headline text-xl font-extrabold uppercase tracking-wide flex items-center gap-2">
        <span className="inline-block w-1.5 h-5 rounded-full bg-brand" aria-hidden="true" />
        {children}
      </h2>
      {link && (
        <Link href={link} className="text-sm font-semibold text-brand-text hover:underline">
          Ver mais →
        </Link>
      )}
    </div>
  );
}

const COLS: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Grade que nunca deixa buraco: ajusta o número de colunas à quantidade
 * de notícias e corta o excedente para fechar linhas completas.
 */
export function CardGrid({ articles, maxCols = 4 }: { articles: Article[]; maxCols?: 2 | 3 | 4 }) {
  if (!articles.length) return null;
  // com 1 ou 2 notícias, cartões grandes ficariam desproporcionais: usa lista horizontal
  if (articles.length < 3) {
    return (
      <div className="-mt-5">
        {articles.map((a) => (
          <ArticleListItem key={a.id} article={a} />
        ))}
      </div>
    );
  }
  const cols = Math.min(maxCols, articles.length);
  const rows = Math.max(1, Math.floor(articles.length / cols));
  const visible = articles.slice(0, cols * rows);
  return (
    <div className={`grid gap-x-6 gap-y-5 sm:gap-y-8 ${COLS[cols]}`}>
      {visible.map((a) => (
        <ArticleCard key={a.id} article={a} />
      ))}
    </div>
  );
}
