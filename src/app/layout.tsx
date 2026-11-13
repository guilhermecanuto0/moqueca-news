import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BreakingBar } from "@/components/BreakingBar";
import { CookieBanner } from "@/components/CookieBanner";
import { BackToTop } from "@/components/HeaderClient";
import { Analytics } from "@vercel/analytics/next";
import { isDemoMode } from "@/lib/db";
import { siteUrl } from "@/lib/utils";
import { SITE, socialLinks } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "moqueca.news — Notícias do Espírito Santo e do Brasil",
    template: "%s | moqueca.news",
  },
  description:
    "As notícias mais importantes do Espírito Santo e do Brasil, com olhar capixaba. Grande Vitória, interior, política, economia, esportes e cultura.",
  openGraph: { siteName: "moqueca.news", locale: "pt_BR", type: "website" },
  twitter: { card: "summary_large_image" },
  // Google Discover só mostra a foto grande (e o card destacado) com essa permissão
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
};

export const dynamic = "force-dynamic";

// identidade do veículo para o Google (painel de conhecimento, Google Notícias, busca interna)
function siteJsonLd() {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsMediaOrganization",
        "@id": `${base}/#org`,
        name: SITE.name,
        legalName: SITE.legalName || undefined,
        taxID: SITE.cnpj || undefined,
        url: base,
        logo: { "@type": "ImageObject", url: `${base}/logo.png`, width: 512, height: 512 },
        foundingDate: SITE.founded,
        areaServed: ["Espírito Santo", "Brasil"],
        email: SITE.contactEmail,
        sameAs: socialLinks().length ? socialLinks() : undefined,
        publishingPrinciples: `${base}/politica-editorial`,
        correctionsPolicy: `${base}/politica-editorial#correcoes`,
        ethicsPolicy: `${base}/politica-editorial`,
        masthead: `${base}/sobre#expediente`,
        actionableFeedbackPolicy: `${base}/contato`,
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#site`,
        name: SITE.name,
        url: base,
        inLanguage: "pt-BR",
        publisher: { "@id": `${base}/#org` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${base}/busca?q={q}` },
          "query-input": "required name=q",
        },
      },
    ],
  };
}

// aplica o tema (claro/escuro) antes de pintar a tela, sem "piscar"
const THEME_SCRIPT = `try{var t=localStorage.getItem("moqueca:tema");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd()) }} />
      </head>
      <body className={`${inter.variable} ${serif.variable} antialiased min-h-screen flex flex-col`}>
        {isDemoMode() && (
          <div className="bg-amber-100 text-amber-900 text-xs text-center py-1.5 px-4">
            Modo demonstração: notícias fictícias salvas localmente. Conecte o Supabase para usar o banco real.
          </div>
        )}
        <Header />
        <BreakingBar />
        <main className="flex-1">{children}</main>
        <Footer />
        <BackToTop />
        <CookieBanner />
        <Analytics />
      </body>
    </html>
  );
}
