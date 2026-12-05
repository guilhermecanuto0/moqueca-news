// Checagem leve (sem dependências), antes de instalar tudo: há notícia nova com cara de urgente?
// Escreve "tem=1" ou "tem=0" em $GITHUB_OUTPUT. Uso: node scripts/tem-urgente.mjs
import { appendFileSync } from "fs";
import { ehUrgente } from "./regras.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const desde = new Date(Date.now() - 3 * 3600e3).toISOString();
const r = await fetch(
  `${url}/rest/v1/articles?select=title,subtitle&status=in.(published,correio)&correio_reel_status=is.null&created_at=gte.${desde}&limit=200`,
  { headers: { apikey: key, Authorization: `Bearer ${key}` } },
);
const lista = r.ok ? await r.json() : [];
const achados = lista.filter(ehUrgente);
console.log(r.ok ? `${lista.length} notícias novas, ${achados.length} com cara de urgente` : `Supabase ${r.status}`);
achados.slice(0, 5).forEach((a) => console.log(`  · ${a.title}`));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `tem=${achados.length ? 1 : 0}\n`);
