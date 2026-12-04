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
  // a 1ª página só traz 10 itens, e o site publica mais do que isso entre uma coleta e outra
  { name: "Aqui Notícias", url: "https://www.aquinoticias.com/feed/?paged=2", region: "es", only: "correio" },
  { name: "Espírito Santo Notícias", url: "https://www.espiritosantonoticias.com.br/feed/", region: "es", only: "correio" },
  { name: "Dia a Dia ES", url: "https://www.diaadiaes.com.br/feed/", region: "es", only: "correio" },
  { name: "Maratimba", url: "https://www.maratimba.com/feed/", region: "es", only: "correio" },
  { name: "Prefeitura de Cachoeiro", url: "https://www.cachoeiro.es.gov.br/feed/", region: "es", only: "correio" },
  { name: "Prefeitura de Castelo", url: "https://www.castelo.es.gov.br/feed/", region: "es", only: "correio" },
];

/**
 * Fontes do Correio trazem muita notícia da Grande Vitória. Antes de gastar a IA, só segue o item
 * que cita Cachoeiro, alguma cidade do Sul do ES ou a região ("Sul", "Caparaó").
 */
const CORREIO_TERMOS = [
  "cachoeiro", "sul do es", "sul do estado", "sul capixaba", "caparaó", "caparao", "alegre", "apiacá", "atílio vivácqua",
  "bom jesus do norte", "castelo", "divino de são lourenço", "dores do rio preto", "guaçuí", "ibitirama", "iconha", "iúna", "irupi",
  "itapemirim", "jerônimo monteiro", "marataízes", "mimoso do sul", "muniz freire", "muqui", "piúma", "presidente kennedy",
  "rio novo do sul", "são josé do calçado", "vargem alta", "br-482", "br 482", "br-101 sul",
];
export function interessaAoCorreio(texto: string) {
  const t = texto.toLowerCase();
  return CORREIO_TERMOS.some((x) => t.includes(x));
}

/** Só considera notícias publicadas nas últimas X horas */
export const MAX_AGE_HOURS = 36;
