import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { countByStatus, isDemoMode, listByStatus } from "@/lib/db";
import { getCategory, type Article, type ArticleStatus } from "@/lib/types";
import { paragraphs, timeAgo } from "@/lib/utils";
import { deleteAction, logoutAction, setStatusAction, toggleBreakingAction, toggleFeaturedAction } from "./actions";
import { IngestButton, InstagramButton, LoginForm, ReelButton, SubmitButton } from "./client";
import { ImportLink } from "./ImportLink";

export const metadata: Metadata = { title: "Painel", robots: { index: false } };
// importar por link chama a IA e baixa fotos: pode passar dos 10s padrão
export const maxDuration = 120;

const TABS: { key: ArticleStatus; label: string }[] = [
  { key: "pending", label: "Aguardando aprovação" },
  { key: "published", label: "Publicadas" },
  { key: "rejected", label: "Rejeitadas" },
  { key: "correio", label: "Só Correio" },
];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  if (!(await isAdmin())) {
    return (
      <div className="max-w-sm mx-auto px-4 py-20">
        <h1 className="headline text-3xl font-extrabold mb-6">Painel da redação</h1>
        <LoginForm />
      </div>
    );
  }

  const tabParam = (await searchParams).tab;
  const tab: ArticleStatus = TABS.some((t) => t.key === tabParam) ? (tabParam as ArticleStatus) : "pending";
  const [counts, rows] = await Promise.all([countByStatus(), listByStatus(tab)]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="headline text-3xl font-extrabold">Painel da redação</h1>
          <div className="text-sm text-muted mt-1">
            {isDemoMode() ? "Banco local de demonstração" : "Conectado ao Supabase"} ·{" "}
            <Link href="/admin/nova" className="text-brand-text font-semibold hover:underline">
              + Escrever notícia
            </Link>{" "}
            ·{" "}
            <form action={logoutAction} className="inline">
              <button className="hover:underline">Sair</button>
            </form>
          </div>
        </div>
        <IngestButton />
      </div>

      <ImportLink />

      <div className="flex gap-1 border-b border-line mb-6 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin?tab=${t.key}`}
            className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${
              tab === t.key ? "border-brand text-brand-text" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {t.label}
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                t.key === "pending" && counts.pending > 0 ? "bg-brand text-white" : "bg-line text-muted"
              }`}
            >
              {counts[t.key]}
            </span>
          </Link>
        ))}
      </div>

      {rows.length === 0 && (
        <p className="text-center text-muted py-16">
          {tab === "pending" ? "Fila vazia. Clique em “Buscar notícias agora” para trazer novidades." : "Nada por aqui."}
        </p>
      )}

      <div className="space-y-4">
        {rows.map((a) => (
          <AdminCard key={a.id} a={a} />
        ))}
      </div>
    </div>
  );
}

function AdminCard({ a }: { a: Article }) {
  const c = getCategory(a.category);
  const preview = paragraphs(a.body).slice(0, 2).join(" ");
  return (
    <article className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold uppercase tracking-wider" style={{ color: c?.color }}>
          {c?.name}
        </span>
        {a.city && <span className="text-muted">· {a.city}</span>}
        <span className="text-muted">· {timeAgo(a.published_at ?? a.created_at)}</span>
        {a.ai_generated ? (
          <span className="rounded bg-sea/15 text-sea-dark px-1.5 py-0.5">reescrita por IA</span>
        ) : a.source_url ? (
          <span className="rounded bg-amber-400/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5">rascunho bruto — revise o texto</span>
        ) : null}
        {a.relevance !== null && (
          <span className="rounded bg-line text-muted px-1.5 py-0.5">relevância ES {a.relevance}/10</span>
        )}
        {a.featured && <span className="rounded bg-brand text-white px-1.5 py-0.5">destaque</span>}
        {a.breaking && <span className="rounded bg-red-600 text-white px-1.5 py-0.5 font-bold">URGENTE</span>}
        {a.ig_posted_at && (
          <span className="rounded bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white px-1.5 py-0.5 font-semibold">
            no Instagram
          </span>
        )}
        {a.reel_status === "postado" && (
          <span className="rounded bg-[#0b1f2a] text-white px-1.5 py-0.5 font-semibold">🎬 reel postado</span>
        )}
        {a.reel_status === "gerando" && (
          <span className="rounded bg-sea/15 text-sea-dark px-1.5 py-0.5 font-semibold">🎬 gerando reel…</span>
        )}
        {a.reel_status === "erro" && (
          <span className="rounded bg-red-600/10 text-red-600 px-1.5 py-0.5 font-semibold">🎬 reel falhou</span>
        )}
        {a.status === "published" && (a.views ?? 0) > 0 && (
          <span className="rounded bg-line text-muted px-1.5 py-0.5">{a.views} leituras</span>
        )}
      </div>
      <h2 className="headline text-xl font-bold leading-snug mt-2">{a.title}</h2>
      <p className="text-sm text-muted mt-1">{a.subtitle}</p>
      <p className="text-sm mt-2 line-clamp-3">{preview}</p>
      {a.source_url && (
        <p className="text-xs text-muted mt-2">
          Fonte:{" "}
          <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-text">
            {a.source_name}
          </a>
        </p>
      )}
      <div className="flex flex-wrap gap-3 text-xs mt-2">
        <a href={`/api/social/${a.id}/feed.jpg`} target="_blank" className="text-brand-text hover:underline">
          Ver arte do post
        </a>
        <a href={`/api/social/${a.id}/story.jpg`} target="_blank" className="text-brand-text hover:underline">
          Ver arte do story
        </a>
      </div>
      <div className="flex flex-wrap items-start gap-2 mt-4">
        {a.status !== "published" && (
          <form action={setStatusAction.bind(null, a.id, "published")}>
            <SubmitButton className="h-9 px-4 rounded-lg bg-green-700 text-white text-sm font-semibold hover:bg-green-800">
              ✓ Aprovar e publicar
            </SubmitButton>
          </form>
        )}
        {a.status !== "published" && (
          <InstagramButton
            id={a.id}
            approve
            label="✓ Aprovar + Instagram"
            className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white text-sm font-semibold hover:opacity-90"
          />
        )}
        <Link
          href={`/admin/editar/${a.id}`}
          className="h-9 px-4 rounded-lg border border-line text-sm font-semibold inline-flex items-center hover:border-foreground"
        >
          Editar
        </Link>
        {a.status === "published" && (
          <>
            <Link
              href={`/noticia/${a.slug}`}
              className="h-9 px-4 rounded-lg border border-line text-sm font-semibold inline-flex items-center hover:border-foreground"
            >
              Ver no site
            </Link>
            {!a.ig_posted_at && (
              <InstagramButton
                id={a.id}
                label="📲 Postar no Instagram"
                className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white text-sm font-semibold hover:opacity-90"
              />
            )}
            {a.reel_status !== "postado" && a.reel_status !== "gerando" && (
              <ReelButton
                id={a.id}
                label={a.reel_status === "erro" ? "🎬 Tentar o reel de novo" : "🎬 Gerar reel"}
                className="h-9 px-4 rounded-lg bg-[#0b1f2a] text-white text-sm font-semibold hover:opacity-90"
              />
            )}
            <form action={toggleFeaturedAction.bind(null, a.id)}>
              <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold hover:border-foreground">
                {a.featured ? "Tirar do destaque" : "★ Destacar na capa"}
              </SubmitButton>
            </form>
            <form action={toggleBreakingAction.bind(null, a.id)}>
              <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold hover:border-red-600">
                {a.breaking ? "Tirar de urgente" : "⚡ Marcar urgente"}
              </SubmitButton>
            </form>
            <form action={setStatusAction.bind(null, a.id, "pending")}>
              <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold hover:border-foreground">
                Despublicar
              </SubmitButton>
            </form>
          </>
        )}
        {a.status === "pending" && (
          <form action={setStatusAction.bind(null, a.id, "rejected")}>
            <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold text-red-700 hover:border-red-700">
              ✕ Rejeitar
            </SubmitButton>
          </form>
        )}
        {a.status === "rejected" && (
          <form action={setStatusAction.bind(null, a.id, "pending")}>
            <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold hover:border-foreground">
              ↩ Voltar para a fila
            </SubmitButton>
          </form>
        )}
        {a.status === "rejected" && (
          <form action={deleteAction.bind(null, a.id)}>
            <SubmitButton className="h-9 px-4 rounded-lg border border-line text-sm font-semibold text-red-700 hover:border-red-700">
              Excluir de vez
            </SubmitButton>
          </form>
        )}
      </div>
    </article>
  );
}
