/**
 * Editoria e nota decididas por regra fixa, a partir do que a IA identifica.
 * A IA responde "onde" (alcance + cidade), "sobre o quê" (tema) e "que tipo de conteúdo";
 * a editoria final sai daqui, para "Espírito Santo" não virar a gaveta de tudo.
 * Sem imports: também é usado por scripts em Node puro.
 */

export const SCOPES = ["grande-vitoria", "interior", "estado", "nacional"] as const;
export const TOPICS = ["politica", "economia", "esportes", "cultura", "geral"] as const;
export const KINDS = ["noticia", "servico", "comportamento", "celebridade"] as const;

export type Scope = (typeof SCOPES)[number];
export type Topic = (typeof TOPICS)[number];
export type Kind = (typeof KINDS)[number];
type Category = "espirito-santo" | "grande-vitoria" | "interior" | "politica" | "economia" | "brasil" | "esportes" | "cultura";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const GRANDE_VITORIA = ["Vitória", "Vila Velha", "Serra", "Cariacica", "Viana", "Guarapari", "Fundão"];

// os outros 71 municípios do Espírito Santo
const INTERIOR = [
  "Afonso Cláudio", "Água Doce do Norte", "Águia Branca", "Alegre", "Alfredo Chaves", "Alto Rio Novo", "Anchieta",
  "Apiacá", "Aracruz", "Atílio Vivácqua", "Baixo Guandu", "Barra de São Francisco", "Boa Esperança",
  "Bom Jesus do Norte", "Brejetuba", "Cachoeiro de Itapemirim", "Castelo", "Colatina", "Conceição da Barra",
  "Conceição do Castelo", "Divino de São Lourenço", "Domingos Martins", "Dores do Rio Preto", "Ecoporanga",
  "Governador Lindenberg", "Guaçuí", "Ibatiba", "Ibiraçu", "Ibitirama", "Iconha", "Irupi", "Itaguaçu", "Itapemirim",
  "Itarana", "Iúna", "Jaguaré", "Jerônimo Monteiro", "João Neiva", "Laranja da Terra", "Linhares", "Mantenópolis",
  "Marataízes", "Marechal Floriano", "Marilândia", "Mimoso do Sul", "Montanha", "Mucurici", "Muniz Freire", "Muqui",
  "Nova Venécia", "Pancas", "Pedro Canário", "Pinheiros", "Piúma", "Ponto Belo", "Presidente Kennedy",
  "Rio Bananal", "Rio Novo do Sul", "Santa Leopoldina", "Santa Maria de Jetibá", "Santa Teresa",
  "São Domingos do Norte", "São Gabriel da Palha", "São José do Calçado", "São Mateus", "São Roque do Canaã",
  "Sooretama", "Vargem Alta", "Venda Nova do Imigrante", "Vila Pavão", "Vila Valério",
];

const GV = new Set(GRANDE_VITORIA.map(norm));
const INT = new Set(INTERIOR.map(norm));

/** Região do ES de uma cidade, ou null se não for município capixaba */
export function esRegion(city: string | null | undefined, uf?: string | null): "grande-vitoria" | "interior" | null {
  if (!city) return null;
  if (uf && norm(uf) !== "es") return null; // ex.: Viana (MA), Serra (outro estado)
  const c = norm(city.replace(/\s*[-/(,].*$/, "")); // "Vitória (ES)", "Serra - ES"
  if (GV.has(c)) return "grande-vitoria";
  if (INT.has(c)) return "interior";
  return null;
}

/** O texto cita o Espírito Santo ou um município capixaba? (rede de segurança para fontes nacionais) */
export function mentionsES(text: string) {
  const t = ` ${norm(text)} `;
  if (/ espirito santo | capixaba| es /.test(t)) return true;
  // nomes de cidade com mais de uma palavra são seguros; nomes curtos e ambíguos (Serra, Viana, Castelo, Alegre) não
  return [...GRANDE_VITORIA, ...INTERIOR]
    .map(norm)
    .filter((c) => c.includes(" ") || ["vitoria", "vila velha", "cariacica", "guarapari", "linhares", "colatina", "aracruz"].includes(c))
    .some((c) => t.includes(` ${c} `));
}

export interface ClassifyInput {
  scope: Scope;
  topic: Topic;
  kind: Kind;
  city: string | null;
  uf?: string | null;
  relevance: number;
  sourceRegion: "es" | "brasil";
  text: string; // título + linha fina + corpo, para checar menção ao ES
}

export function classify(i: ClassifyInput): { category: Category; relevance: number } {
  const region = esRegion(i.city, i.uf);
  // fonte nacional só vira notícia capixaba se o texto falar do ES
  const national = i.scope === "nacional" || (i.sourceRegion === "brasil" && !mentionsES(i.text) && !region);

  let category: Category;
  if (i.topic !== "geral") category = i.topic;
  else if (national) category = "brasil";
  else if (region) category = region;
  else if (i.scope === "grande-vitoria" || i.scope === "interior") category = i.scope;
  else category = "espirito-santo";

  let relevance = Math.max(0, Math.min(10, Math.round(i.relevance)));
  // fofoca, moda, dieta, "looks": nota baixa (cai abaixo do corte e vai para os rejeitados)
  if (i.kind === "comportamento" || i.kind === "celebridade") relevance = Math.min(relevance, 3);
  // nacional sem ligação com o ES: no máximo 7
  else if (national) relevance = Math.min(relevance, 7);

  return { category, relevance };
}
