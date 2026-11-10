import Link from "next/link";
import { getBreaking } from "@/lib/db";

export async function BreakingBar() {
  const a = await getBreaking().catch(() => null);
  if (!a) return null;
  return (
    <div className="bg-brand text-white">
      <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center gap-3">
        <span className="shrink-0 rounded bg-white text-brand-text text-[11px] font-extrabold uppercase tracking-widest px-2 py-1 animate-pulse">
          Urgente
        </span>
        <Link href={`/noticia/${a.slug}`} className="font-semibold leading-snug hover:underline line-clamp-2">
          {a.title}
        </Link>
      </div>
    </div>
  );
}
