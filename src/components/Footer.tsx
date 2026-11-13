import Link from "next/link";
import { CATEGORIES } from "@/lib/types";
import { Logo } from "./Logo";
import { SITE } from "@/lib/site";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon, XIcon, YouTubeIcon } from "./icons";

const SOCIAL = [
  { key: "instagram", label: "Instagram", Icon: InstagramIcon },
  { key: "whatsapp", label: "Canal no WhatsApp", Icon: WhatsAppIcon },
  { key: "tiktok", label: "TikTok", Icon: TikTokIcon },
  { key: "youtube", label: "YouTube", Icon: YouTubeIcon },
  { key: "x", label: "X", Icon: XIcon },
  { key: "facebook", label: "Facebook", Icon: FacebookIcon },
] as const;

export function Footer() {
  return (
    <footer className="bg-ink text-white/75 border-t-4 border-sea mt-16">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-3 text-sm leading-relaxed text-white/60">
            As notícias mais importantes do Espírito Santo e do Brasil, com tempero capixaba.
          </p>
          {SOCIAL.some((s) => SITE.social[s.key]) && (
            <div className="flex gap-2 mt-5">
              {SOCIAL.filter((s) => SITE.social[s.key]).map(({ key, label, Icon }) => (
                <a
                  key={key}
                  href={SITE.social[key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="size-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-brand transition-colors"
                >
                  <Icon />
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <h3 className="text-white font-semibold mb-3 text-sm uppercase tracking-wide">Editorias</h3>
          <ul className="grid grid-cols-2 gap-y-1.5 text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/${c.slug}`} className="hover:text-sea">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="text-sm space-y-1.5">
          <h3 className="text-white font-semibold mb-3 uppercase tracking-wide">Sobre</h3>
          <p className="text-white/60">
            Conteúdo produzido com apoio de inteligência artificial e revisado pela nossa equipe antes de ser publicado. Sempre citamos a fonte original.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2">
            <Link href="/sobre" className="hover:text-sea">Sobre e expediente</Link>
            <Link href="/politica-editorial" className="hover:text-sea">Política editorial</Link>
            <Link href="/contato" className="hover:text-sea">Contato</Link>
            <Link href="/privacidade" className="hover:text-sea">Privacidade</Link>
            <Link href="/feed.xml" className="hover:text-sea">Feed RSS</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 text-xs text-white/50 text-center py-4">
        © {new Date().getFullYear()} moqueca.news · {SITE.city}
        {SITE.legalName && <> · {SITE.legalName}</>}
        {SITE.cnpj && <> · CNPJ {SITE.cnpj}</>}
      </div>
    </footer>
  );
}
