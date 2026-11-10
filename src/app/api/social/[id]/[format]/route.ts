import { getById } from "@/lib/db";
import { renderCard, type CardFormat } from "@/lib/social-card";

// Prévia das artes do Instagram: /api/social/<id>/feed.jpg ou /story.jpg
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const { id, format } = await params;
  const f = format.replace(/\.jpe?g$/, "") as CardFormat;
  if (f !== "feed" && f !== "story") return new Response("formato inválido", { status: 400 });
  const a = await getById(id);
  if (!a) return new Response("não encontrada", { status: 404 });
  const jpg = await renderCard(a, f);
  return new Response(new Uint8Array(jpg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
  });
}
