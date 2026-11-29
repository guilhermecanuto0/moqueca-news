// Atualiza a situação do reel na notícia (usado pelo GitHub Actions)
import "./env.mjs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { MARCAS, marcaDosArgs, semOpcoes } from "./marcas.mjs";

export async function setReelStatus(id, status, extra = {}, marca = MARCAS.moqueca) {
  const c = marca.colunas;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await sb
    .from("articles")
    .update({ [c.status]: status, [c.atualizado]: new Date().toISOString(), ...extra })
    .eq("id", id);
  if (error) console.warn("  (não foi possível salvar a situação do reel:", error.message + ")");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [id, status] = semOpcoes(process.argv.slice(2));
  await setReelStatus(id, status, {}, marcaDosArgs());
}
