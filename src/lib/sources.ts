/**
 * Fontes monitoradas pelo robô. Para adicionar uma fonte, basta incluir o RSS aqui.
 *
 * As fotos das fontes são reaproveitadas com o crédito "Fonte: Reprodução <nome da fonte>".
 */
export interface Source {
  name: string;
  url: string;
  region: "es" | "brasil";
  /** "correio": fonte local usada só nos reels do Correio do Itabira (não publica no site) */
  only?: "correio";
}

export function imageCredit(sourceName: string) {
  return `Fonte: Reprodução ${sourceName}`;
}

export const SOURCES: Source[] = [
  { name: "A Gazeta", url: "https://www.agazeta.com.br/rss", region: "es" },
  { name: "g1 ES", url: "https://g1.globo.com/rss/g1/espirito-santo/", region: "es" },
  { name: "Folha Vitória", url: "https://www.folhavitoria.com.br/feed/", region: "es" },
  { name: "Agência Brasil", url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml", region: "brasil" },
];

/**
 * Fontes de Cachoeiro de Itapemirim e do Sul do ES, só para o Correio do Itabira (@correiodoitabira).
 * As notícias são reescritas pela IA e guardadas com status "correio": servem de base para os reels
 * e nunca aparecem no moqueca.news.
 */
export const CORREIO_SOURCES: Source[] = [
  { name: "Aqui Notícias", url: "https://www.aquinoticias.com/feed/", region: "es", only: "correio" },
  { name: "Prefeitura de Cachoeiro", url: "https://www.cachoeiro.es.gov.br/feed/", region: "es", only: "correio" },
  { name: "Prefeitura de Castelo", url: "https://www.castelo.es.gov.br/feed/", region: "es", only: "correio" },
];

/** Só considera notícias publicadas nas últimas X horas */
export const MAX_AGE_HOURS = 36;
