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
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
};

export const dynamic = "force-dynamic";

// aplica o tema (claro/escuro) antes de pintar a tela, sem "piscar"
const THEME_SCRIPT = `try{var t=localStorage.getItem("moqueca:tema");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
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
