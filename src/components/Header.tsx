import Link from "next/link";
import { CATEGORIES } from "@/lib/types";
import { todayLong } from "@/lib/utils";
import { Logo } from "./Logo";

export function Header() {
  return (
    <header className="bg-surface border-b border-line sticky top-0 z-30">
      <div className="hidden md:block border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-8 flex items-center justify-between text-xs text-muted">
          <span className="first-letter:uppercase">{todayLong()}</span>
          <span>Vitória · Espírito Santo</span>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link href="/" aria-label="moqueca.news — página inicial">
          <Logo />
        </Link>
        <form action="/busca" className="flex items-center">
          <label htmlFor="q" className="sr-only">
            Buscar notícias
          </label>
          <input
            id="q"
            name="q"
            placeholder="Buscar"
            className="w-28 sm:w-56 h-9 rounded-full border border-line bg-background px-4 text-sm outline-none focus:border-brand"
          />
        </form>
      </div>
      <nav className="bg-brand">
        <ul className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto no-scrollbar">
          <li>
            <Link href="/" className="block px-3 py-2.5 text-sm font-semibold text-white/95 hover:bg-brand-dark whitespace-nowrap">
              Início
            </Link>
          </li>
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/${c.slug}`}
                className="block px-3 py-2.5 text-sm font-semibold text-white/95 hover:bg-brand-dark whitespace-nowrap"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
