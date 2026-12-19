// Palavras que separam notícia de serviço e fato urgente. Sem dependências: roda até antes do npm ci.
const SEM_ACENTO = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Serviço e agenda (vagas, cursos, feiras, vacinação...): rendem pouco como reel, vão só para o story */
const SERVICO =
  /\b(vagas?|emprego|sine|curso|cursos|qualifica|capacita|feira|seminario|palestra|formatura|conferencia|vacina|multivacina|inscric|edital|matricula|mutirao|programacao|homenage|oficina|workshop|ambiente de negocios|premiac|premio|exposicao|campeonato municipal|show|festa|festival|fecap|atrac|confirmad[oa]s? (na|no|para)|carnaval|blocos? de|selo|natal|reveillon|horario de atendimento|alter[ao]u? (o )?horario|novo horario|plano de investimentos?|aprova plano|consorcio|audiencia publica|sessao solene|ponto facultativo|expediente|recesso|calendario)/;
export const ehServico = (a) => SERVICO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

/** Fato que mexe com a cidade agora: sai fora da grade, assim que chega */
const URGENTE =
  /\b(morre|morte|morto|morta|mortos|homicid|assassin|baleado|executado|incendio|desab|deslizamento|soterr|enchente|alagamento|alagad|cheia do rio|transbord|temporal|tempestade|alerta (de|para) chuva|alerta laranja|alerta vermelho|emergencia|calamidade|interdit|bloquead|tiroteio|fuga de presos|rompimento|prefeito (e )?preso|vereador (e )?preso|cassad|afastad|desabrigad|desalojad|fora de casa|emboscada|desaparecid|refem|sequestr|naufrag|afogad|esfaque|latrocinio|feminicid)/;
export const ehUrgente = (a) => URGENTE.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));


/**
 * Polêmica local: dinheiro público e conflito no município (Câmara x prefeito, contas, CPI, obra parada...).
 * É o que mais faz a cidade comentar; nunca vai para o story e sobe na fila do Correio.
 */
const POLEMICA =
  /\b(camara|vereador|cpi|comissao processante|cassa|contas (rejeit|reprov)|rejeita contas|tce|tribunal de contas|mpes|ministerio publico|improbidade|investiga|afastad|obras? (parada|paralisad|atrasad|abandonad)|superfatur|licitac|contrato emergencial|desvio|nepotismo|diarias|reajuste|subsidio|iptu|tarifa|questiona|recursos? (publico|da enchente)|verba)/;
// palavra forte vale sempre; "Câmara", "vereador" ou "reajuste" ao lado de concurso, inscrição ou evento é serviço, não polêmica
const POLEMICA_FORTE =
  /\b(cpi|comissao processante|cassa|contas (rejeit|reprov)|rejeita contas|tribunal de contas|tce|mpes|ministerio publico|improbidade|investiga|superfatur|licitac|contrato emergencial|desvio|nepotismo|verba|recursos? (publico|da enchente)|obras? (parada|paralisad|atrasad|abandonad))/;
export const ehPolemica = (a) => {
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  return POLEMICA_FORTE.test(t) || (POLEMICA.test(t) && !SERVICO.test(t) && !/\bconcurso/.test(t));
};

/** Crime e polícia: o tema que mais rende no Correio */
const CRIME =
  /\b(policia|pm |preso|presa|prisao|apreend|droga|trafic|suspeit|roub|furt|assalt|homicid|assassin|baleado|tiroteio|operacao|mandado|flagrante|delegacia|ato infracional|investigad)/;
export const ehCrime = (a) => CRIME.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""} `));

/**
 * Tragédia com gente: morte, pedido de ajuda, desaparecimento. Com crime, é o que mais estoura no Correio
 * (dez/2026: videomaker que morreu, fotógrafo precisando de sangue, pescador no naufrágio, 5 mil views cada).
 */
const TRAGEDIA =
  /\b(morre|morte|morto|morta|faleceu|falece|velori|sepult|luto|doacao[a-z ]{0,12}sangue|doar sangue|doadores|precisa de ajuda|vaquinha|desaparecid|naufrag|afogad|emboscada)/;
export const ehTragedia = (a) => TRAGEDIA.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));

/** Nome de gente no título (duas palavras com maiúscula que não são lugar nem órgão): história de alguém da cidade */
const NAO_PESSOA =
  /^(cachoeiro|itapemirim|policia|guarda|defesa|civil|militar|federal|rodoviaria|espirito|santo|sul|camara|prefeitura|rio|vila|velha|alegre|castelo|marataizes|vargem|alta|mimoso|muqui|presidente|kennedy|atilio|vivacqua|jeronimo|monteiro|iconha|piuma|novo|estrela|norte|justica|ministerio|publico|corpo|bombeiros|detran|samu|hospital|santa|casa|infantil|defensoria|sao|jose|calcado|bom|jesus|apiaca|guacui|alegre|dores|divino|ibitirama|irupi|iuna|muniz|freire|ibatiba|venda|nova|imigrante|anchieta|guarapari|vitoria|serra|cariacica|viana|linhares|colatina|brasil|governo|estado|tribunal|contas|assembleia|natal|ano|dia|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|segunda|terca|quarta|quinta|sexta|sabado|domingo|br|es|pm|pc|mp|tce)$/;
export const citaPessoa = (a) =>
  [...String(a.title ?? "").matchAll(/(?:^|[\s,(])([A-ZÀ-Ý][a-zà-ÿ]{2,}) (?:(?:de|da|do|dos|das) )?([A-ZÀ-Ý][a-zà-ÿ]{2,})/g)].some(
    (m, i) => !(i === 0 && m.index === 0 && !/^[A-ZÀ-Ý]/.test(m[2])) && !NAO_PESSOA.test(SEM_ACENTO(m[1])) && !NAO_PESSOA.test(SEM_ACENTO(m[2])),
  );

/**
 * Tempo sem extremo (previsão, frio, calor, nível do rio sem cheia): rende pouco no Correio (média de 183 views).
 * Só vira reel quando é urgente (desabrigados, cheia, alerta laranja ou vermelho); fora isso, vai para o story.
 */
const TEMPO = /\b(chuva|chuvoso|previsao|frente fria|frio|calor|temperatura|sensacao termica|nivel do rio|rio itapemirim|defesa civil|clima|ventania|ventos?|umidade|neblina|garoa)/;
const TEMPO_EXTREMO = /\b(alerta|vitima|resgat|acidente|ferid|morre|morte|cheia|enchente|ilhad|desabrig|desaloj|transbord|alag|deslizamento|desmorona|soterr|recorde|interdit|evacu|risco|temporal|granizo|calamidade|emergencia)/;
export const ehTempoExtremo = (a) => TEMPO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`)) && TEMPO_EXTREMO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));
export const ehTempoComum = (a) => {
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  return TEMPO.test(t) && !TEMPO_EXTREMO.test(t) && !ehUrgente(a);
};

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
