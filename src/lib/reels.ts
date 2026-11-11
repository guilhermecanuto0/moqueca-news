import "server-only";

/**
 * Reels: o vídeo é renderizado com HyperFrames (Chrome + FFmpeg), que não roda na Vercel.
 * O painel dispara o workflow .github/workflows/reel.yml, que gera o vídeo e posta via WoopSocial.
 */
const REPO = process.env.GITHUB_REPO || "guilhermecanuto0/moqueca-news";
const WORKFLOW = "reel.yml";

export function reelsEnabled() {
  return !!process.env.GITHUB_DISPATCH_TOKEN;
}

export async function dispatchReel(articleId: string) {
  if (!reelsEnabled()) throw new Error("Defina GITHUB_DISPATCH_TOKEN na Vercel para gerar reels");
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_DISPATCH_TOKEN!.trim()}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref: process.env.GITHUB_REF_NAME_REELS || "main", inputs: { article_id: articleId } }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
