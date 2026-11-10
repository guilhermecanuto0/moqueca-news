import Link from "next/link";
import { CATEGORIES } from "@/lib/types";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-stone-900 text-stone-300 mt-16">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-3 text-sm leading-relaxed text-stone-400">
            As notícias mais importantes do Espírito Santo e do Brasil, com tempero capixaba.
          </p>
        </div>
        <div>
          <h3 className="text-white font-semibold mb-3 text-sm uppercase tracking-wide">Editorias</h3>
          <ul className="grid grid-cols-2 gap-y-1.5 text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/${c.slug}`} className="hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="text-sm space-y-1.5">
          <h3 className="text-white font-semibold mb-3 uppercase tracking-wide">Sobre</h3>
          <p className="text-stone-400">
            Conteúdo produzido com apoio de inteligência artificial e revisado pela nossa equipe antes de ser publicado. Sempre citamos a fonte original.
          </p>
          <Link href="/feed.xml" className="inline-block hover:text-white">
            Feed RSS
          </Link>
        </div>
      </div>
      <div className="border-t border-stone-800 text-xs text-stone-500 text-center py-4">
        © {new Date().getFullYear()} moqueca.news
      </div>
    </footer>
  );
}
