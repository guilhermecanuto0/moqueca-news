// Regras de alcance do Correio do Itabira: stories, notícia de serviço e urgência.
// O que fica guardado (stories do dia, se o perfil aceita reel de teste) vai num arquivo privado do Storage.
import "./env.mjs";
import { createClient } from "@supabase/supabase-js";
import { dia } from "./agenda.mjs";

import { ehServico, ehUrgente } from "./regras.mjs";
export { ehServico, ehUrgente };

/** Quantos stories de cada tipo por dia, no máximo (para quem segue não começar a pular) */
export const LIMITE = { curiosidade: 2, destaque: 2, servico: 2, urgente: 2, resumo: 1, maisVistos: 2 };

const sb = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
// cada marca guarda o próprio estado; sem "--marca moqueca" na linha de comando, é o Correio (como sempre foi)
const MARCA_ARG = process.argv.includes("--marca") ? process.argv[process.argv.indexOf("--marca") + 1] : null;
const BUCKET = ["moqueca", "vargem"].includes(MARCA_ARG) ? MARCA_ARG : "correio";
const ARQ = "alcance.json";

async function ler() {
  const { data } = await sb().storage.from(BUCKET).download(ARQ);
  return data ? JSON.parse(await data.text()) : {};
}
async function gravar(e) {
  const { error: semBucket } = await sb().storage.getBucket(BUCKET);
  if (semBucket) await sb().storage.createBucket(BUCKET, { public: false });
  // guarda só os últimos 10 dias
  const dias = Object.keys(e.dias ?? {}).sort().slice(-10);
  e.dias = Object.fromEntries(dias.map((d) => [d, e.dias[d]]));
  const { error } = await sb().storage.from(BUCKET).upload(ARQ, Buffer.from(JSON.stringify(e, null, 1)), { contentType: "application/json", upsert: true });
  if (error) console.warn("  (não salvou o estado de alcance:", error.message + ")");
}

/** Quantos já saíram hoje deste tipo ("curiosidade", "destaque", "servico", "urgente") */
export async function contagem(tipo) {
  return (await ler()).dias?.[dia()]?.[tipo] ?? 0;
}
export const cabe = async (tipo) => (await contagem(tipo)) < LIMITE[tipo];

export async function contar(tipo) {
  const e = await ler();
  e.dias ??= {};
  const d = (e.dias[dia()] ??= {});
  d[tipo] = (d[tipo] ?? 0) + 1;
  await gravar(e);
}

/** Reel de teste (mostrado primeiro a quem não segue). Desliga sozinho se o Instagram recusar. */
export async function testeLigado() {
  return !(await ler()).testeRecusado;
}
export async function desligarTeste(motivo) {
  const e = await ler();
  if (e.testeRecusado) return;
  e.testeRecusado = { em: new Date().toISOString(), motivo: String(motivo).slice(0, 200) };
  await gravar(e);
  console.log("::warning::Reel de teste recusado pelo Instagram; as curiosidades seguem como reel normal.");
}

/** Reels de teste enviados (id do post), para conferir se o Instagram recusou depois */
export async function anotarTeste(postId) {
  const e = await ler();
  e.testes = [...(e.testes ?? []), { post: postId, em: new Date().toISOString() }].slice(-20);
  await gravar(e);
}
export async function testesRecentes() {
  return ((await ler()).testes ?? []).filter((t) => Date.now() - new Date(t.em) < 3 * 864e5);
}
