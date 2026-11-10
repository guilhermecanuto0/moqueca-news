/**
 * Fontes monitoradas pelo robô. Para adicionar uma fonte, basta incluir o RSS aqui.
 *
 * As fotos das fontes são reaproveitadas com o crédito "Fonte: Reprodução <nome da fonte>".
 */
export interface Source {
  name: string;
  url: string;
  region: "es" | "brasil";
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

/** Só considera notícias publicadas nas últimas X horas */
export const MAX_AGE_HOURS = 36;
