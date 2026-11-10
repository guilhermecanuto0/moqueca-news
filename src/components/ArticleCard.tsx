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
      className={`text-[11px] font-bold uppercase tracking-wider hover:underline ${className}`}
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
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={article.image_url}
        alt=""
        referrerPolicy="no-referrer"
        className={`object-cover w-full h-full bg-line ${className}`}
        loading="lazy"
      />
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
      <span className="absolute left-4 top-3 text-white/85 text-xs font-bold uppercase tracking-widest">{c?.name}</span>
    </div>
  );
}

function Meta({ article }: { article: Article }) {
  return (
    <p className="text-xs text-muted mt-2">
      {article.city ? `${article.city} · ` : ""}
      {timeAgo(article.published_at)}
    </p>
  );
}

/** Manchete principal */
export function HeroCard({ article }: { article: Article }) {
  return (
    <article className="group">
      <Link href={`/noticia/${article.slug}`} className="block aspect-[16/9] rounded-lg overflow-hidden">
        <ArticleImage article={article} className="group-hover:scale-[1.02] transition-transform duration-500" />
      </Link>
      <div className="mt-4">
        <CategoryTag slug={article.category} />
        <Link href={`/noticia/${article.slug}`}>
          <h2 className="headline text-2xl sm:text-4xl font-extrabold leading-tight mt-1 group-hover:text-brand-text transition-colors">
            {article.title}
          </h2>
        </Link>
        <p className="text-muted mt-2 text-base sm:text-lg leading-snug">{article.subtitle}</p>
        <Meta article={article} />
      </div>
    </article>
  );
}

/** Card médio com imagem */
export function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="group">
      <Link href={`/noticia/${article.slug}`} className="block aspect-[16/10] rounded-md overflow-hidden">
        <ArticleImage article={article} className="group-hover:scale-[1.03] transition-transform duration-500" />
      </Link>
      <div className="mt-3">
        <CategoryTag slug={article.category} />
        <Link href={`/noticia/${article.slug}`}>
          <h3 className="headline text-lg font-bold leading-snug mt-0.5 group-hover:text-brand-text transition-colors">
            {article.title}
          </h3>
        </Link>
        <Meta article={article} />
      </div>
    </article>
  );
}

/** Linha compacta sem imagem (listas laterais) */
export function ArticleRow({ article, index }: { article: Article; index?: number }) {
  return (
    <article className="flex gap-3 py-3 border-b border-line last:border-0 group">
      {index !== undefined && (
        <span className="headline text-3xl font-extrabold text-brand/30 leading-none w-7 shrink-0">{index + 1}</span>
      )}
      <div>
        <CategoryTag slug={article.category} />
        <Link href={`/noticia/${article.slug}`}>
          <h3 className="font-semibold leading-snug group-hover:text-brand-text transition-colors">{article.title}</h3>
        </Link>
        <p className="text-xs text-muted mt-1">{timeAgo(article.published_at)}</p>
      </div>
    </article>
  );
}

/** Item de lista horizontal (página de editoria / busca) */
export function ArticleListItem({ article }: { article: Article }) {
  return (
    <article className="grid grid-cols-[120px_1fr] sm:grid-cols-[220px_1fr] gap-4 py-5 border-b border-line group">
      <Link href={`/noticia/${article.slug}`} className="block aspect-[4/3] rounded-md overflow-hidden">
        <ArticleImage article={article} />
      </Link>
      <div>
        <CategoryTag slug={article.category} />
        <Link href={`/noticia/${article.slug}`}>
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

export function SectionTitle({ children, href }: { children: React.ReactNode; href?: string }) {
  return (
    <div className="flex items-end justify-between border-b-2 border-sea mb-5 pb-1.5">
      <h2 className="headline text-xl font-extrabold uppercase tracking-wide flex items-center gap-2">
        <span className="inline-block w-1.5 h-5 rounded-full bg-brand" aria-hidden="true" />
        {children}
      </h2>
      {href && (
        <Link href={href} className="text-sm font-semibold text-brand-text hover:underline">
          Ver mais →
        </Link>
      )}
    </div>
  );
}
