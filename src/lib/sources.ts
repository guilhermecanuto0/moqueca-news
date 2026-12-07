/**
 * Fontes monitoradas pelo robô. Para adicionar uma fonte, basta incluir o RSS aqui.
 *
 * As fotos das fontes são reaproveitadas com o crédito "Fonte: Reprodução <nome da fonte>".
 */
export interface Source {
  name: string;
  url: string;
  region: "es" | "brasil";
  /** "correio": fonte local usada só nos reels (Correio do Itabira e Vargem Alta Agora); não publica no site */
  only?: "correio";
  /** "vargem": só segue o item que é de Vargem Alta (fontes do Vargem Alta Agora) */
  local?: "vargem";
  /** "prefeitura-vargem-alta": a lista de notícias do site da prefeitura vem em JSON, não em RSS */
  formato?: "prefeitura-vargem-alta";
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
  { name: "Prefeitura de Alegre", url: "https://www.alegre.es.gov.br/feed/", region: "es", only: "correio" },
  { name: "Folha Capixaba", url: "https://www.folhacapixaba.com.br/feed/", region: "es", only: "correio" },
  // dinheiro público e conflito nos municípios: o filtro abaixo só deixa passar o que cita o Sul do ES
  { name: "TCE-ES", url: "https://www.tcees.tc.br/feed/", region: "es", only: "correio" },
  { name: "MP-ES", url: "https://www.mpes.mp.br/feed/", region: "es", only: "correio" },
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
// palavra inteira: "alegre" não pode casar com "Porto Alegre" nem "castelo" com "Castelo Branco"
const FALSOS_SUL = /porto alegre|castelo branco|castelo de (areia|cartas)/g;
const escapar = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CORREIO_RE = new RegExp(`(^|[^\\p{L}])(${CORREIO_TERMOS.map(escapar).join("|")})(?=$|[^\\p{L}])`, "u");
export function interessaAoCorreio(texto: string) {
  return CORREIO_RE.test(texto.toLowerCase().replace(FALSOS_SUL, " "));
}

/**
 * Fontes do Vargem Alta Agora (@vargemaltaagora). Em dez/2026 só 1 de 1.207 notícias coletadas era de Vargem Alta:
 * a cidade precisa das próprias fontes. Guardadas com status "correio" (reels, nunca o site): servem ao Vargem e ao Correio.
 * conexaoes.com.br é o veículo que mais publica sobre a cidade (o RSS traz só os 15 últimos itens).
 */
export const VARGEM_SOURCES: Source[] = [
  { name: "Conexão ES", url: "https://www.conexaoes.com.br/rss.xml", region: "es", only: "correio", local: "vargem" },
  {
    name: "Prefeitura de Vargem Alta",
    url: "https://www.vargemalta.es.gov.br/noticia/get_post/0/10",
    region: "es",
    only: "correio",
    formato: "prefeitura-vargem-alta",
  },
  { name: "Montanhas Capixabas", url: "https://www.montanhascapixabas.com.br/feed/", region: "es", only: "correio", local: "vargem" },
  { name: "Aqui Notícias", url: "https://www.aquinoticias.com/feed/", region: "es", only: "correio", local: "vargem" },
];

/** O item é de Vargem Alta? (cidade, gentílico ou distrito com nome que não existe em outro lugar) */
const VARGEM_RE = /vargem alta|vargem-altense|vargemaltense|jacigu[aá]/i;
export function interessaAoVargem(texto: string) {
  return VARGEM_RE.test(texto);
}

/** Só considera notícias publicadas nas últimas X horas */
export const MAX_AGE_HOURS = 36;
