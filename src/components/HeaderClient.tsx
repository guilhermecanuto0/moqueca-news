"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/types";
import { Logo } from "./Logo";

const INSTITUTIONAL = [
  { href: "/sobre", label: "Sobre e expediente" },
  { href: "/contato", label: "Contato" },
  { href: "/privacidade", label: "Privacidade" },
];

export function HeaderClient({ today }: { today: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // fecha o menu ao trocar de página
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <header className={`bg-surface border-b border-line sticky top-0 z-30 transition-shadow ${scrolled ? "shadow-md" : ""}`}>
        <div className={`hidden md:block bg-ink text-white/80 overflow-hidden transition-all duration-300 ${scrolled ? "max-h-0" : "max-h-8"}`}>
          <div className="max-w-6xl mx-auto px-4 h-8 flex items-center justify-between text-xs">
            <span className="first-letter:uppercase">{today}</span>
            <span>Vitória · Espírito Santo</span>
          </div>
        </div>
        <div
          className={`max-w-6xl mx-auto px-4 flex items-center justify-between gap-3 transition-all duration-300 ${
            scrolled ? "h-12" : "h-16"
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOpen(true)}
              aria-label="Abrir menu"
              className="size-10 -ml-2 rounded-lg flex items-center justify-center hover:bg-line"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link href="/" aria-label="moqueca.news — página inicial" className={`origin-left transition-transform duration-300 ${scrolled ? "scale-[0.85]" : ""}`}>
              <Logo />
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <form action="/busca" className="hidden sm:flex items-center">
              <label htmlFor="q" className="sr-only">
                Buscar notícias
              </label>
              <input
                id="q"
                name="q"
                placeholder="Buscar"
                className="w-44 lg:w-56 h-9 rounded-full border border-line bg-background px-4 text-sm outline-none focus:border-brand"
              />
            </form>
            <Link href="/busca" aria-label="Buscar" className="sm:hidden size-10 rounded-lg flex items-center justify-center hover:bg-line">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </div>
        <nav className="bg-sea relative">
          <ul className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto no-scrollbar">
            {[{ slug: "", name: "Início" }, ...CATEGORIES].map((c) => {
              const href = `/${c.slug}`;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={`block px-3 py-2.5 text-sm font-bold whitespace-nowrap transition-colors ${
                      isActive(href) ? "bg-brand text-white" : "text-[#0b1f2a] hover:bg-brand hover:text-white"
                    }`}
                  >
                    {c.name}
                  </Link>
                </li>
              );
            })}
          </ul>
          {/* degradê na borda: indica que dá para arrastar o menu */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-sea to-transparent lg:hidden" />
        </nav>
      </header>

      {/* menu lateral */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        aria-hidden={!open}
      >
        <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
        <aside
          className={`absolute inset-y-0 left-0 w-[85%] max-w-xs bg-surface shadow-2xl flex flex-col transition-transform duration-300 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="h-16 px-4 flex items-center justify-between border-b border-line">
            <Logo />
            <button onClick={() => setOpen(false)} aria-label="Fechar menu" className="size-10 rounded-lg flex items-center justify-center hover:bg-line">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <form action="/busca" className="p-4 border-b border-line">
            <input
              name="q"
              placeholder="Buscar notícias"
              className="w-full h-10 rounded-full border border-line bg-background px-4 text-sm outline-none focus:border-brand"
            />
          </form>
          <nav className="flex-1 overflow-y-auto py-2">
            <p className="px-4 pt-2 pb-1 text-[11px] font-bold uppercase tracking-widest text-muted">Editorias</p>
            {[{ slug: "", name: "Início", color: "#40c3d6" }, ...CATEGORIES].map((c) => (
              <Link
                key={c.slug}
                href={`/${c.slug}`}
                className={`flex items-center gap-3 px-4 py-2.5 font-semibold hover:bg-line ${isActive(`/${c.slug}`) ? "text-brand-text" : ""}`}
              >
                <span className="size-2.5 rounded-full" style={{ background: c.color }} />
                {c.name}
              </Link>
            ))}
            <p className="px-4 pt-5 pb-1 text-[11px] font-bold uppercase tracking-widest text-muted">moqueca.news</p>
            {INSTITUTIONAL.map((l) => (
              <Link key={l.href} href={l.href} className="block px-4 py-2 text-sm text-muted hover:text-foreground">
                {l.label}
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("moqueca:tema", next ? "dark" : "light");
    } catch {
      /* ignora */
    }
  }
  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Usar modo claro" : "Usar modo escuro"}
      title={dark ? "Modo claro" : "Modo escuro"}
      className="size-10 rounded-lg flex items-center justify-center hover:bg-line"
    >
      {dark ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      )}
    </button>
  );
}

export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      onClick={() => window.scrollTo({ top: 0 })}
      aria-label="Voltar ao topo"
      className={`fixed right-4 bottom-20 sm:bottom-6 z-40 size-11 rounded-full bg-brand text-white shadow-lg flex items-center justify-center transition-all ${
        show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}
