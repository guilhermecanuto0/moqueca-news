import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contato", description: "Fale com a redação do moqueca.news." };

export default function ContatoPage() {
  return (
    <Prose title="Fale com a redação">
      <p>Tem uma sugestão de pauta, encontrou um erro ou quer anunciar? Fale com a gente.</p>
      <div className="grid gap-4 sm:grid-cols-3 not-prose">
        {[
          { t: "Sugestão de pauta", d: "Viu algo acontecendo na sua cidade? Conte pra gente.", s: "Sugestão de pauta" },
          { t: "Correção", d: "Encontrou uma informação errada? Envie o link da notícia.", s: "Correção" },
          { t: "Anuncie", d: "Fale com a gente sobre espaços publicitários.", s: "Publicidade" },
        ].map((c) => (
          <a
            key={c.t}
            href={`mailto:${SITE.contactEmail}?subject=${encodeURIComponent(`[moqueca.news] ${c.s}`)}`}
            className="block rounded-xl border border-line bg-surface p-5 no-underline! hover:border-sea transition-colors"
          >
            <span className="block headline text-lg font-bold text-foreground">{c.t}</span>
            <span className="block text-sm text-muted mt-1">{c.d}</span>
          </a>
        ))}
      </div>
      <p>
        E-mail: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
      </p>
    </Prose>
  );
}
