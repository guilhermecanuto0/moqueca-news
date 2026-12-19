import { NextResponse } from "next/server";
import { runIngest } from "@/lib/ingest";
import { dispararUrgenteCorreio } from "@/lib/urgente-correio";

// Chamado pelo agendador (Vercel Cron ou pg_cron do Supabase) a cada X minutos.
// Exige o cabeçalho "Authorization: Bearer <CRON_SECRET>".
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const result = await runIngest();
  // fato grave no Sul do ES: o reel urgente do Correio sai logo depois da coleta, sem esperar o agendamento do GitHub
  const urgente = await dispararUrgenteCorreio().catch((e) => `urgente: ${String(e?.message ?? e).slice(0, 120)}`);
  return NextResponse.json({ ...result, urgente });
}
