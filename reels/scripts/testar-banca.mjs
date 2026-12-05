// Ensaio da banca: pega as últimas notícias do Sul, escreve o roteiro e a legenda e passa pela banca,
// sem gerar vídeo e sem publicar nada. Uso: node scripts/testar-banca.mjs [quantas=3]
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { MARCAS, garantirHashtags } from "./marcas.mjs";
import { roteiroNarrado } from "./roteiro-narrado.mjs";
import { revisar } from "./banca.mjs";
import { getArticle } from "./make-reel.mjs";

const n = Number(process.argv[2]) || 3;
const marca = MARCAS.correio;
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const lista = (await marca.candidatos(sb, new Date(Date.now() - 48 * 3600e3).toISOString())).slice(0, n);
let ok = 0;
for (const c of lista) {
  const a = await getArticle(c.id);
  console.log(`\n=== ${a.title}`);
  try {
    const r = await revisar("narrado", await roteiroNarrado(a), a);
    console.log("  falas aprovadas:\n" + r.blocos.map((b) => `    · ${b.fala}`).join("\n"));
    const leg = marca.legendaReserva(a);
    await revisar("legenda", { texto: garantirHashtags(leg, marca) }, a);
    ok++;
  } catch (e) {
    console.log(`  ✖ ${e.message}`);
  }
}
console.log(`\n${ok} de ${lista.length} aprovados`);
