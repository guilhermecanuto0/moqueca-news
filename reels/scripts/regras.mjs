// Palavras que separam notícia de serviço e fato urgente. Sem dependências: roda até antes do npm ci.
const SEM_ACENTO = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Serviço e agenda (vagas, cursos, feiras, vacinação...): rendem pouco como reel, vão só para o story */
const SERVICO =
  /\b(vagas?|emprego|sine|curso|cursos|qualifica|capacita|feira|seminario|palestra|formatura|conferencia|vacina|multivacina|inscric|edital|matricula|mutirao|programacao|homenage|oficina|workshop|ambiente de negocios|premiac|premio|exposicao|campeonato municipal|show|festa|festival|fecap|atrac|confirmad[oa]s? (na|no|para)|carnaval|blocos? de|selo|natal|reveillon)/;
export const ehServico = (a) => SERVICO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

/** Fato que mexe com a cidade agora: sai fora da grade, assim que chega */
const URGENTE =
  /\b(morre|morte|morto|morta|mortos|homicid|assassin|baleado|executado|incendio|desab|deslizamento|soterr|enchente|alagamento|alagad|cheia do rio|transbord|temporal|tempestade|alerta (de|para) chuva|alerta laranja|alerta vermelho|emergencia|calamidade|interdit|bloquead|tiroteio|fuga de presos|rompimento|prefeito (e )?preso|vereador (e )?preso|cassad|afastad)/;
export const ehUrgente = (a) => URGENTE.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));


/**
 * Polêmica local: dinheiro público e conflito no município (Câmara x prefeito, contas, CPI, obra parada...).
 * É o que mais faz a cidade comentar; nunca vai para o story e sobe na fila do Correio.
 */
const POLEMICA =
  /\b(camara|vereador|cpi|comissao processante|cassa|contas (rejeit|reprov)|rejeita contas|tce|tribunal de contas|mpes|ministerio publico|improbidade|investiga|afastad|obras? (parada|paralisad|atrasad|abandonad)|superfatur|licitac|contrato emergencial|desvio|nepotismo|diarias|reajuste|subsidio|iptu|tarifa|questiona|recursos? (publico|da enchente)|verba)/;
export const ehPolemica = (a) => POLEMICA.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

/** Crime e polícia: o tema que mais rende no Correio */
const CRIME =
  /\b(policia|pm |preso|presa|prisao|apreend|droga|trafic|suspeit|roub|furt|assalt|homicid|assassin|baleado|tiroteio|operacao|mandado|flagrante|delegacia|ato infracional|investigad)/;
export const ehCrime = (a) => CRIME.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""} `));

/** Acidente sem morte: rende pouco (média de 20 visualizações) */
const ACIDENTE = /\b(acidente|colisao|capot|batida|engavetamento|tomb)/;
export const ehAcidenteSemMorte = (a) => {
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  return ACIDENTE.test(t) && !/\b(morre|morte|morto|morta|mortos)/.test(t);
};

/** Política estadual ou nacional: fora do Correio, que é só do Sul do ES */
const FORA_DA_REGIAO =
  /\b(governador|governo do estado|assembleia|deputad|senad|pazolini|casagrande|ricardo ferraco|lula|bolsonaro|stf|brasilia|planalto|congresso)/;
export const ehForaDaRegiao = (a) => FORA_DA_REGIAO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));
