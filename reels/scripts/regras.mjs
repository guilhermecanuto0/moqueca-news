// Palavras que separam notícia de serviço e fato urgente. Sem dependências: roda até antes do npm ci.
const SEM_ACENTO = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Serviço e agenda (vagas, cursos, feiras, vacinação...): rendem pouco como reel, vão só para o story */
const SERVICO =
  /\b(vagas?|emprego|sine|curso|cursos|qualifica|capacita|feira|seminario|palestra|formatura|conferencia|vacina|multivacina|inscric|edital|matricula|mutirao|programacao|homenage|oficina|workshop|ambiente de negocios|premiac|exposicao|campeonato municipal)/;
export const ehServico = (a) => SERVICO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

/** Fato que mexe com a cidade agora: sai fora da grade, assim que chega */
const URGENTE =
  /\b(morre|morte|morto|morta|mortos|homicid|assassin|baleado|executado|incendio|desab|deslizamento|soterr|enchente|alagamento|alagad|cheia do rio|transbord|temporal|tempestade|alerta (de|para) chuva|alerta laranja|alerta vermelho|emergencia|calamidade|interdit|bloquead|acidente grave|engavetamento|tiroteio|fuga de presos|rompimento)/;
export const ehUrgente = (a) => URGENTE.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

