// Gera no computador os vídeos das próximas curiosidades e deixa prontos no Storage, com a data certa no cabeçalho.
// O servidor só posta: economiza o tempo grátis do GitHub (cada uma levaria ~10 min lá).
// Uso: node scripts/preparar-curiosidades.mjs [até AAAA-MM-DD] [--refazer id,id]
import "./env.mjs";
import { readFile } from "fs/promises";
import { createClient } from "@supabase/supabase-js";
import { dia } from "./agenda.mjs";
import { caminhoPronto, comprimir, narradoPauta, pautas, pautasPostadas } from "./narrado.mjs";

const ate = process.argv.slice(2).find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) ?? "9999";
const refazer = process.argv.includes("--refazer") ? process.argv[process.argv.indexOf("--refazer") + 1].split(",") : [];
const st = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage.from("correio");
const nomes = async (p) => ((await st.list(p, { limit: 1000 })).data ?? []).map((f) => f.name);

// limpa os vídeos de dias que já passaram
for (const d of await nomes("prontos")) if (d < dia()) await st.remove((await nomes(`prontos/${d}`)).map((f) => `prontos/${d}/${f}`));

const feitas = await pautasPostadas();
const fila = (await pautas()).filter((p) => p.data && p.data >= dia() && p.data <= ate && !feitas[p.id]).sort((a, b) => a.data.localeCompare(b.data));
let falhas = 0;
for (const p of fila) {
  const destino = caminhoPronto(p.id, p.data);
  if (!refazer.includes(p.id) && (await nomes(`prontos/${p.data}`)).includes(`${p.id}.mp4`)) continue;
  try {
    const { out } = await narradoPauta(p, { data: new Date(`${p.data}T12:00:00-03:00`) });
    const { error } = await st.upload(destino, await readFile(comprimir(out)), { contentType: "video/mp4", upsert: true });
    if (error) throw error;
    console.log(`PRONTO ${p.data} ${p.id}`);
  } catch (e) {
    falhas++;
    console.log(`FALHOU ${p.data} ${p.id}: ${e.message}`);
  }
}
process.exit(falhas ? 1 : 0);
