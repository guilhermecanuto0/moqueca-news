// Relógio do @correiodoitabira: dispara o reel-correio.yml ~1 h antes de cada vaga de notícia, com a vaga marcada
// (o reel fica agendado no WoopSocial para o horário certo). Chamado pelo cron-job.org nos minutos 00 das
// 06h, 07h, 08h, 10h, 13h, 15h, 16h e 20h (Brasília): cada chamada cai na janela de uma só vaga.
// Reserva: se o relógio falhou e a vaga passou há menos de 2 h sem reel, dispara para publicar já.
import { execFileSync } from "child_process";

// vagas de notícia do Correio (mesma grade de reels/scripts/agenda.mjs, horário de Brasília)
export const VAGAS = ["06:45", "08:00", "09:30", "11:00", "14:00", "16:00", "17:30", "21:00"];
const DE = 95; // dispara entre 95 min
const ATE = 35; // e 35 min antes da vaga
const ATRASO = 120; // reserva: até 2 h depois da vaga

const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
const agora = new Date(process.env.RELOGIO_AGORA ?? Date.now());
const hojeBR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
const vagas = VAGAS.map((h) => ({ h, t: new Date(`${hojeBR}T${h}:00-03:00`).getTime() }));

const runs = JSON.parse(
  gh("run", "list", "--workflow", "reel-correio.yml", "--limit", "40", "--json", "createdAt,displayTitle,status,conclusion"),
);
const disparos = (v) => runs.filter((r) => r.displayTitle === `Reel do Correio da vaga ${v.h}` && new Date(r.createdAt).getTime() >= v.t - 3 * 3600e3);
const viva = (v) => disparos(v).find((r) => r.status !== "completed" || r.conclusion === "success");

// na hora: a vaga cuja janela contém agora
let vaga = vagas.find((v) => agora >= v.t - DE * 60e3 && agora <= v.t - ATE * 60e3);
let comoReserva = false;
if (!vaga) {
  // reserva: a vaga mais recente que passou sem reel
  vaga = vagas.filter((v) => agora > v.t - ATE * 60e3 && agora <= v.t + ATRASO * 60e3 && !viva(v)).at(-1);
  comoReserva = true;
}
if (!vaga) {
  console.log(`${agora.toISOString()}: fora de janela, nada a fazer`);
  process.exit(0);
}
const vivo = viva(vaga);
if (vivo) {
  console.log(`vaga ${hojeBR} ${vaga.h}: já disparada (${vivo.createdAt}, ${vivo.status} ${vivo.conclusion ?? ""})`);
  process.exit(0);
}
if (disparos(vaga).length >= 2) {
  console.log(`vaga ${hojeBR} ${vaga.h}: ${disparos(vaga).length} tentativas falharam, desisto`);
  process.exit(0);
}
if (process.env.RELOGIO_SECO) {
  console.log(`vaga ${hojeBR} ${vaga.h}: dispararia agora${comoReserva ? " (reserva, publica já)" : ""} (modo seco)`);
  process.exit(0);
}
gh("workflow", "run", "reel-correio.yml", "--ref", "main", "-f", "formato=narrado", "-f", `vaga=${vaga.h}`);
console.log(`vaga ${hojeBR} ${vaga.h}: reel disparado${comoReserva ? " (reserva, publica já)" : ""}`);
