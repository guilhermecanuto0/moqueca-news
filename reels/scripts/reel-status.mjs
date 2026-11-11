// Atualiza a situação do reel na notícia (usado pelo GitHub Actions)
import "./env.mjs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

export async function setReelStatus(id, status, extra = {}) {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await sb
    .from("articles")
    .update({ reel_status: status, reel_updated_at: new Date().toISOString(), ...extra })
    .eq("id", id);
  if (error) console.warn("  (não foi possível salvar a situação do reel:", error.message + ")");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [id, status] = process.argv.slice(2);
  await setReelStatus(id, status);
}
