// Relógio do @moqueca.es: dispara o reel.yml ~1 h antes de cada vaga da grade, com a vaga marcada
// (o reel fica agendado no WoopSocial para o horário certo). Chamado pelo cron-job.org às 08:07, 09:37, 10:37,
// 12:07, 15:37, 19:07 e 21:07 (Brasília); cada janela abaixo contém uma só dessas chamadas.
import { execFileSync } from "child_process";

// vagas de notícia do moqueca (mesma grade de reels/scripts/agenda.mjs, horário de Brasília)
export const VAGAS = ["09:00", "10:30", "11:45", "13:00", "16:30", "20:00", "22:00"];
const DE = 75; // dispara entre 75 min
const ATE = 40; // e 40 min antes da vaga

const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
const agora = new Date(process.env.RELOGIO_AGORA ?? Date.now());
const hojeBR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);

const vaga = VAGAS.map((h) => ({ h, t: new Date(`${hojeBR}T${h}:00-03:00`) })).find(
  (v) => agora >= v.t.getTime() - DE * 60e3 && agora <= v.t.getTime() - ATE * 60e3,
);
if (!vaga) {
  console.log(`${agora.toISOString()}: fora de janela, nada a fazer`);
  process.exit(0);
}

// já disparado para esta vaga hoje (e não falhou)?
const titulo = `Reel da vaga ${vaga.h}`;
const runs = JSON.parse(gh("run", "list", "--workflow", "reel.yml", "--limit", "30", "--json", "createdAt,displayTitle,status,conclusion"));
const desde = vaga.t.getTime() - 3 * 3600e3;
const feitos = runs.filter((r) => r.displayTitle === titulo && new Date(r.createdAt).getTime() >= desde);
const vivo = feitos.find((r) => r.status !== "completed" || r.conclusion === "success");
if (vivo) {
  console.log(`vaga ${hojeBR} ${vaga.h}: já disparada (${vivo.createdAt}, ${vivo.status} ${vivo.conclusion ?? ""})`);
  process.exit(0);
}
if (feitos.length >= 2) {
  console.log(`vaga ${hojeBR} ${vaga.h}: ${feitos.length} tentativas falharam, desisto`);
  process.exit(0);
}
if (process.env.RELOGIO_SECO) {
  console.log(`vaga ${hojeBR} ${vaga.h}: dispararia agora (modo seco)`);
  process.exit(0);
}
gh("workflow", "run", "reel.yml", "--ref", "main", "-f", "formato=narrado", "-f", `vaga=${vaga.h}`);
console.log(`vaga ${hojeBR} ${vaga.h}: reel disparado`);
