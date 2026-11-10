/**
 * Fontes monitoradas pelo robô. Para adicionar uma fonte, basta incluir o RSS aqui.
 *
 * useImages: só reaproveitamos fotos de fontes com licença aberta (ex.: Agência Brasil,
 * Creative Commons BY). Fotos de jornais privados têm direitos autorais.
 */
export interface Source {
  name: string;
  url: string;
  region: "es" | "brasil";
  useImages?: boolean;
  imageCredit?: string;
}

export const SOURCES: Source[] = [
  { name: "A Gazeta", url: "https://www.agazeta.com.br/rss", region: "es" },
  { name: "g1 ES", url: "https://g1.globo.com/rss/g1/espirito-santo/", region: "es" },
  { name: "Folha Vitória", url: "https://www.folhavitoria.com.br/feed/", region: "es" },
  {
    name: "Agência Brasil",
    url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml",
    region: "brasil",
    useImages: true,
    imageCredit: "Foto: Agência Brasil (CC BY 4.0)",
  },
];

/** Só considera notícias publicadas nas últimas X horas */
export const MAX_AGE_HOURS = 36;
