// Grade diária do Correio do Itabira: 10 reels, em horário de Brasília.
// O GitHub atrasa de 50 min a 2h20, então cada execução começa ~2h30 antes e o reel fica AGENDADO
// no WoopSocial para sair na hora certa.

/** Melhores horários do dia (almoço e começo da noite): sempre das curiosidades */
export const VAGAS_CURIOSIDADE = ["12:15", "19:00"];

/** Notícias: hora em que vão ao ar → formato. Todas narradas: o narrado rende ~4x o cartão sem voz (dez/2026) */
export const VAGAS_NOTICIA = {
  "06:45": "narrado",
  "08:00": "narrado",
  "09:30": "narrado",
  "11:00": "narrado",
  "14:00": "narrado",
  "16:00": "narrado",
  "17:30": "narrado",
  "21:00": "narrado",
};

/**
 * Grade do moqueca.news (@moqueca.es): 7 notícias (cartão e narrado) e 2 curiosidades capixabas nos mesmos
 * horários nobres do Correio (cada marca posta no próprio perfil, então não disputam a vaga).
 */
export const GRADE_MOQUECA = {
  curiosidade: VAGAS_CURIOSIDADE,
  noticia: {
    "06:45": "cartao",
    "08:30": "narrado",
    "10:30": "cartao",
    "14:00": "narrado",
    "16:30": "cartao",
    "18:00": "narrado",
    "21:00": "narrado",
  },
};

/** Grade de cada marca */
export const GRADES = {
  correio: { curiosidade: VAGAS_CURIOSIDADE, noticia: VAGAS_NOTICIA },
  moqueca: GRADE_MOQUECA,
};

/** Dia em Brasília, AAAA-MM-DD */
export const dia = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/** "12:15" de um dia (hoje, por padrão) → Date */
export const horaDaVaga = (vaga, d = dia()) => new Date(`${d}T${vaga}:00-03:00`);

const FOLGA = 5 * 60e3; // o agendamento precisa de alguma antecedência
const RESPIRO = 30 * 60e3; // distância mínima entre uma notícia atrasada e uma curiosidade

/**
 * Quando a notícia vai ao ar: na hora da vaga ou, se ela já passou, agora (null = publicar na hora).
 * Notícia atrasada não encosta na curiosidade: espera meia hora depois dela.
 */
export function quandoNoticia(vaga, agora = new Date()) {
  const alvo = vaga ? horaDaVaga(vaga, dia(agora)) : agora;
  if (alvo - agora > FOLGA) return alvo;
  for (const v of VAGAS_CURIOSIDADE) {
    const c = horaDaVaga(v, dia(agora));
    if (Math.abs(c - agora) < RESPIRO) return new Date(c.getTime() + RESPIRO);
  }
  return null;
}

/** Curiosidade atrasada ainda sai no dia, se a vaga passou há menos de 3 horas. undefined = perdeu a vaga */
export function quandoCuriosidade(vaga, agora = new Date()) {
  const alvo = horaDaVaga(vaga, dia(agora));
  if (alvo - agora > FOLGA) return alvo;
  return agora - alvo < 3 * 3600e3 ? null : undefined;
}
