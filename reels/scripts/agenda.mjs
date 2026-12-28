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
 * Grade do moqueca.news (@moqueca.es), revista com as métricas de dez/2026: o dia com 9 reels teve mediana de 15 views,
 * e os horários fortes foram 9h–11h, 13h e 16h. Agora são 6 notícias, todas narradas.
 * Sem curiosidade desde 10/12/2026: as do moqueca tiveram 12, 13 e 118 views, contra mediana de 136 das notícias;
 * a vaga virou notícia às 11h45 (entre 10h30 e 13h, para não encostar em nenhuma).
 */
export const GRADE_MOQUECA = {
  curiosidade: [],
  noticia: {
    "09:00": "narrado",
    "10:30": "narrado",
    "11:45": "narrado",
    "13:00": "narrado",
    "16:30": "narrado",
    "20:00": "narrado",
    "22:00": "narrado",
  },
};

/**
 * Grade do Vargem Alta Agora (@vargemaltaagora): as fontes trazem ~2 notícias de Vargem Alta por dia (dez/2026),
 * então são só 3 vagas, nos horários de quem mora no interior (cedo, almoço e começo da noite). Vaga sem notícia fica vazia.
 */
export const GRADE_VARGEM = {
  curiosidade: ["12:15"],
  // 8 notícias por dia: Vargem Alta primeiro, a região (cidades vizinhas, ES-164) completa as vagas
  noticia: {
    "07:00": "narrado",
    "08:30": "narrado",
    "10:30": "narrado",
    "13:00": "narrado",
    "15:00": "narrado",
    "17:00": "narrado",
    "19:00": "narrado",
    "21:00": "narrado",
  },
};

/** Grade de cada marca */
export const GRADES = {
  correio: { curiosidade: VAGAS_CURIOSIDADE, noticia: VAGAS_NOTICIA },
  moqueca: GRADE_MOQUECA,
  vargem: GRADE_VARGEM,
};

/** Dia em Brasília, AAAA-MM-DD */
export const dia = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/** "12:15" de um dia (hoje, por padrão) → Date */
export const horaDaVaga = (vaga, d = dia()) => new Date(`${d}T${vaga}:00-03:00`);

const FOLGA = 5 * 60e3; // o agendamento precisa de alguma antecedência
const RESPIRO = 30 * 60e3; // distância mínima entre uma notícia atrasada e uma curiosidade
// nenhuma execução começa mais de ~2h30 antes da vaga: vaga a mais de 4 h é a de ontem chegando atrasada
// (o GitHub chegou a atrasar 15 h em 11/12/2026 e o reel das 20h tomou a vaga das 20h do dia seguinte): sai na hora
const ANTECEDENCIA_MAX = 4 * 3600e3;

/**
 * Quando a notícia vai ao ar: na hora da vaga ou, se ela já passou, agora (null = publicar na hora).
 * Notícia atrasada não encosta na curiosidade: espera meia hora depois dela.
 */
export function quandoNoticia(vaga, agora = new Date()) {
  const alvo = vaga ? horaDaVaga(vaga, dia(agora)) : agora;
  if (alvo - agora > ANTECEDENCIA_MAX) return null;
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
