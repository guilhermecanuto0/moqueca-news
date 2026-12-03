// Sobe os trechos de vídeo das curiosidades para o Storage privado.
// Uso: node scripts/subir-clipes.mjs <pasta-com-<pauta>/<n>.mp4> [pauta…]
import "./env.mjs";
import { readdir, readFile } from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const [raiz, ...so] = process.argv.slice(2);
if (!raiz) throw new Error("Uso: node scripts/subir-clipes.mjs <pasta> [pauta…]");
const st = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
}).storage.from("correio");

let n = 0;
for (const pauta of so.length ? so : await readdir(raiz)) {
  for (const f of (await readdir(path.join(raiz, pauta))).filter((x) => x.endsWith(".mp4"))) {
    const { error } = await st.upload(`clipes/${pauta}/${f}`, await readFile(path.join(raiz, pauta, f)), { contentType: "video/mp4", upsert: true });
    if (error) throw new Error(`${pauta}/${f}: ${error.message}`);
    n++;
  }
}
console.log(`${n} trechos no Storage`);
