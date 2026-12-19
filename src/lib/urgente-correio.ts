import "server-only";
import { ehUrgente } from "../../reels/scripts/regras.mjs";

/**
 * Correio do Itabira: assim que a coleta traz um fato grave do Sul do ES, dispara o robô de urgentes no GitHub.
 * O agendamento de hora em hora do GitHub falha muito (dez/2026: ~4 execuções por dia em vez de 16), e a notícia
 * só chega a cada 2 horas, com a coleta. Disparar daqui tira a espera. O robô confere de novo antes de postar.
 */
const REPO = process.env.CORREIO_GITHUB_REPO || "correio-do-itabira/correio";

export async function dispararUrgenteCorreio(): Promise<string | null> {
  const token = (process.env.CORREIO_DISPATCH_TOKEN || process.env.GITHUB_DISPATCH_TOKEN)?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !url || !key) return null;
  const desde = new Date(Date.now() - 3 * 3600e3).toISOString();
  const r = await fetch(
    `${url}/rest/v1/articles?select=title,subtitle&status=in.(published,correio)&correio_reel_status=is.null&created_at=gte.${desde}&limit=200`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" },
  );
  if (!r.ok) return `urgente: Supabase ${r.status}`;
  const achados = ((await r.json()) as { title: string; subtitle: string | null }[]).filter(ehUrgente);
  if (!achados.length) return null;
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/reel-correio-urgente.yml/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref: "main" }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  return res.ok ? `urgente disparado: ${achados[0].title.slice(0, 80)}` : `urgente: GitHub ${res.status}`;
}
