import { NextResponse } from "next/server";
import { incrementViews } from "@/lib/db";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview/i;

export async function POST(req: Request) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  const { id } = await req.json().catch(() => ({}));
  if (typeof id === "string" && UUID.test(id)) {
    await incrementViews(id).catch(() => {});
  }
  return new NextResponse(null, { status: 204 });
}
