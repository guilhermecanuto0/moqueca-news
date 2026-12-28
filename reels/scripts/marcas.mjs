// Marcas que usam a máquina de reels. Cada uma tem seu perfil no Instagram, seus textos para a IA,
// seu visual (composição HyperFrames) e suas colunas de situação do reel no banco.
// Escolha pela linha de comando: --marca correio (padrão: moqueca)
import { buildComposition as moquecaComposition } from "./composicao.mjs";
import { buildComposition as correioComposition } from "./composicao-correio.mjs";
import { ehPolemica, ehCrime, ehServico, ehAcidenteSemMorte, ehForaDaRegiao, ehUrgente, ehTragedia, citaPessoa, ehTempoComum } from "./regras.mjs";

const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s*[-/(,].*$/, "")
    .trim();

/** Municípios do Sul do ES cobertos pelo Correio (Cachoeiro vem primeiro em tudo) */
export const SUL_CIDADES = [
  "Cachoeiro de Itapemirim", "Alegre", "Apiacá", "Atílio Vivácqua", "Bom Jesus do Norte", "Castelo",
  "Divino de São Lourenço", "Dores do Rio Preto", "Guaçuí", "Ibitirama", "Iúna", "Irupi", "Itapemirim",
  "Iconha", "Jerônimo Monteiro", "Marataízes", "Mimoso do Sul", "Muniz Freire", "Muqui", "Piúma", "Presidente Kennedy",
  "Rio Novo do Sul", "São José do Calçado", "Vargem Alta",
];
const SUL_SET = new Set(SUL_CIDADES.map(norm));
export const isCachoeiro = (city) => norm(city) === "cachoeiro de itapemirim" || norm(city) === "cachoeiro";
export const isSul = (city) => isCachoeiro(city) || SUL_SET.has(norm(city));
/** Texto que cita Cachoeiro, uma cidade do Sul do ES ou a região */
const SEM_ACENTO = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TERMOS_SUL = [...SUL_CIDADES.map(SEM_ACENTO), "cachoeiro", "sul do es", "sul do estado", "sul capixaba", "caparao", "br-482"];
// palavra inteira: "alegre" não casa com "Porto Alegre", nem "castelo" com "Castelo Branco"
const FALSOS_SUL = /porto alegre|castelo branco|castelo de (areia|cartas)/g;
const SUL_RE = new RegExp(`(^|[^a-z0-9])(${TERMOS_SUL.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=$|[^a-z0-9])`);
export const citaSul = (texto) => SUL_RE.test(SEM_ACENTO(texto).replace(FALSOS_SUL, " "));

// ---- moqueca: peso por tema, medido em 203 reels (dez/2026; mediana de views) ----
// chuva/alerta 108, crime 106, interior 107, Grande Vitória 72, política 54, nacional 49,5, serviço/economia 10–14
const GRANDE_VITORIA = new Set(["vitoria", "vila velha", "serra", "cariacica", "viana", "fundao", "guarapari"].map(norm));
const CHUVA = /\b(chuva|chuvas|temporal|tempestade|alerta|alagamento|alagad|enchente|inmet|defesa civil|ventania|vendaval|ressaca|granizo|frente fria|calor extremo|onda de calor)/;
const ECONOMIA = /\b(preco|precos|imposto|tribut|inflac|salario|concurso|ipva|iptu|reforma|pib|juros|dolar|arrecad|orcamento|empreg|vagas?|economia)/;
const POLITICA = /\b(camara|vereador|prefeit[oa] (anuncia|assina|lanca|inaugura)|secretari[oa]s? (de|do|da)|sessao|projeto de lei|assembleia|deputad|governador|governo do estado|pazolini|casagrande|ricardo ferraco|eleic|partido|mpes|tce)/;
const MUNICIPIOS_ES = new Set([
  ...SUL_CIDADES, "Vitória", "Vila Velha", "Serra", "Cariacica", "Viana", "Fundão", "Guarapari", "Afonso Cláudio", "Água Doce do Norte",
  "Águia Branca", "Alfredo Chaves", "Alto Rio Novo", "Anchieta", "Aracruz", "Baixo Guandu", "Barra de São Francisco", "Boa Esperança",
  "Brejetuba", "Colatina", "Conceição da Barra", "Conceição do Castelo", "Domingos Martins", "Ecoporanga", "Governador Lindenberg",
  "Ibatiba", "Ibiraçu", "Itaguaçu", "Itarana", "Jaguaré", "João Neiva", "Laranja da Terra", "Linhares", "Mantenópolis", "Marechal Floriano",
  "Marilândia", "Montanha", "Mucurici", "Nova Venécia", "Pancas", "Pedro Canário", "Pinheiros", "Ponto Belo", "Rio Bananal",
  "Santa Leopoldina", "Santa Maria de Jetibá", "Santa Teresa", "São Domingos do Norte", "São Gabriel da Palha", "São Mateus",
  "São Roque do Canaã", "Sooretama", "Vargem Alta", "Venda Nova do Imigrante", "Vila Pavão", "Vila Valério",
].map(norm));
export const ehCidadeES = (city) => MUNICIPIOS_ES.has(norm(city));
export const ehInteriorES = (a) => !!a.city && ehCidadeES(a.city) && !GRANDE_VITORIA.has(norm(a.city));
const POLITICO_ES = /\b(pazolini|casagrande|ricardo ferraco|magno malta|contarato|marcos do val|arnaldinho|euclerio|weverson|vidigal|jack rocha)/;
/**
 * Política com nome conhecido ou bastidor (secretariado, eleição, transição): em teste desde 28/12/2026, porque
 * 3 dos 12 reels de política de dezembro passaram de 800 views. A institucional (sessão, projeto de lei) segue perdendo.
 */
const POLITICO =
  /\b(pazolini|casagrande|ricardo ferraco|magno malta|contarato|marcos do val|arnaldinho|euclerio|weverson|vidigal|jack rocha|secretariado|articula|pre-candidat|candidat[oa]s? a|equipe de transicao)/;
/** Conflito que divide a cidade (dez/2026: shows do Café de La Musique suspensos pela Justiça, 54 mil views e 1.095 envios) */
const CONFLITO =
  /\b(justica (suspende|ordena|determina|proibe|manda|barra|obriga|libera|autoriza)|lacra|barulho|som alto|caixas? de som|proibe|proibicao|polemica|protesto|revolta|moradores (reclam|denunci|protest|cobram)|fraude|indenizac|cobranca indevida|impasse|reintegracao|despejo|demolic|embarg)/;
// "política" e "economia" sem cidade misturam o ES com o país (STF, Lula, salário mínimo): só contam como do ES se o texto disser
const CITA_ES = /\b(espirito santo|es|capixabas?|grande vitoria|governo do estado|banestes|mpes|tce-es|findes|ales)\b/;
const doES = (a) => {
  if (a.category === "brasil") return false;
  if (a.city) return ehCidadeES(a.city);
  if (a.category !== "politica" && a.category !== "economia") return true;
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  return CITA_ES.test(t) || POLITICO_ES.test(t);
};
export const ehPolemicaLocal = (a) =>
  doES(a) && (CONFLITO.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`)) || ehPolemica({ title: a.title })); // só o título: "música de câmara" na linha fina não é polêmica
const perguntaMoqueca = (a) => ehPolemicaLocal(a) && !ehTragedia(a) && !/\b(estupr|abuso|feminicid|homicid|assassin|agred|agrid|agress|violen|refe[mn]|balead|tiros|tiroteio|esfaque|facada|espanc|ferid|vitimas?|bebes?|criancas?|surto|carcere|ameac)/.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`));
/** Nacional, economia e serviço: só viram reel quando não há notícia local mais forte */
export function fracaMoqueca(a) {
  if (!doES(a)) return true;
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  if (ehCrime(a) || ehUrgente(a) || CHUVA.test(t) || ehPolemicaLocal(a) || POLITICO.test(t)) return false;
  return ehServico(a) || a.category === "economia" || ECONOMIA.test(t);
}
export function pesoMoqueca(a) {
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  const nacional = a.category === "brasil";
  const crime = ehCrime(a);
  const foraDoES = !!a.city && !ehCidadeES(a.city);
  let p = (a.relevance ?? 0) + (nacional || foraDoES ? 0 : 2) + (a.city && !foraDoES ? 1 : 0);
  if (crime || ehUrgente(a) || CHUVA.test(t)) p += 3;
  if (ehInteriorES(a)) p += 2;
  if (a.category === "esportes") p += 1;
  const polemica = ehPolemicaLocal(a);
  if (polemica && !crime) p += 3;
  // política só perde ponto quando é institucional; se toca segurança, é polêmica ou tem nome conhecido, fica
  if (fracaMoqueca(a) || (!crime && !polemica && !POLITICO.test(t) && POLITICA.test(t))) p -= 3;
  return p;
}

/** Vargem Alta Agora: pedido para seguir, igual em toda legenda */
export const SIGA_VARGEM = "👉 Siga @vargemaltaagora e saiba o que acontece na cidade.";
const CHUVA_VA = /\b(chuva|chuvas|temporal|alerta|alagamento|enchente|deslizamento|defesa civil|granizo|ventania|raios)/;
/** Peso das notícias de Vargem Alta: o que costuma render em perfil local (polícia, chuva, conflito) sobe; serviço desce */
export function pesoVargem(a) {
  const t = SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`);
  let p = a.relevance ?? 0;
  if (ehCrime(a) || ehUrgente(a) || CHUVA_VA.test(t)) p += 3;
  if (ehPolemica(a)) p += 3;
  if (/\bes-164\b|acidente|morre|morte/.test(t)) p += 2;
  if (ehServico(a)) p -= 4;
  return p;
}

/**
 * Região do Vargem Alta Agora: cidades vizinhas e estradas que o morador usa. Vargem Alta tem 1 a 3 notícias por dia;
 * para a grade de 8 reels, as vagas que sobram vão para fatos da região (sempre depois das notícias de Vargem Alta).
 * VARGEM_REGIAO=0 desliga e deixa o perfil só com Vargem Alta.
 */
export const VIZINHAS_VA = [
  "Cachoeiro de Itapemirim", "Castelo", "Rio Novo do Sul", "Itapemirim", "Conceição do Castelo",
  "Venda Nova do Imigrante", "Domingos Martins", "Alfredo Chaves", "Iconha", "Marataízes",
];
const ESTRADAS_VA = /\b(es-164|es-482|es-166|br-101)\b/;
const ehDeVargem = (a) => /vargem alta|jacigu|castelinho|prosperidade|fruteiras/i.test(`${a.city ?? ""} ${a.title} ${a.subtitle ?? ""}`);

/** Pedido para seguir: nenhuma legenda do Correio pedia (dez/2026) */
export const SIGA_CORREIO = "👉 Siga @correiodoitabira e saiba o que acontece em Cachoeiro e no Sul do ES.";

const slugTag = (s) => norm(s).replace(/[^a-z0-9]/g, "");

export const MARCAS = {
  moqueca: {
    id: "moqueca",
    nome: "moqueca.news",
    // perfil no WoopSocial; se só houver uma conta do Instagram conectada, usa ela
    perfil: process.env.WOOPSOCIAL_IG_MOQUECA || "moqueca.es",
    hashtagsFixas: ["moquecanews", "espiritosanto", "capixaba"],
    colunas: { status: "reel_status", post: "ig_reel_post_id", atualizado: "reel_updated_at" },
    pastaSaida: "out",
    janelaHoras: Number(process.env.AUTO_REEL_WINDOW_HOURS) || 14,
    composicao: moquecaComposition,
    musicaVolume: 0.2,
    fotoPB: false,
    roteiroQuem:
      "Você roteiriza reels de notícia do moqueca.news (@moqueca.es, perfil de notícias do Espírito Santo). O cta final pede para mandar o vídeo a quem precisa saber, ligado ao assunto (ex.: 'Manda pra quem mora em Vila Velha.'), até 45 caracteres; nunca mande ler a matéria nem ir a outro site.",
    editoria: (a, categorias) => categorias[a.category] ?? { name: "Notícia", color: "#ec3f97" },
    rankSystem: `Você é o editor de redes sociais do moqueca.news (@moqueca.es), perfil de notícias do Espírito Santo no Instagram.
Escolha quais notícias viram Reel, em ordem de prioridade. O objetivo é ganhar seguidores capixabas: o perfil tem que ser
o lugar onde o ES fica sabendo primeiro do que acontece no estado.
O que os números do perfil mostram (dez/2026): polícia e segurança e polêmica local são o que estoura (as 5 maiores do mês), sempre com
a cidade no título; serviço, economia, concursos, política institucional e notícia nacional quase não são vistos.
- Prioridade máxima: polícia e segurança de repercussão, polêmica local que divide a cidade (Justiça suspende show, fraude, praia,
  barulho, dinheiro público, obra), novidade de caso que já viralizou, chuva, alerta e clima, fatos das cidades do interior (Norte, Serrana, Sul:
  Linhares, Colatina, São Mateus, Aracruz, Cachoeiro, Domingos Martins...), acidentes graves, BR-101 e BR-262, Terceira Ponte,
  greves e transporte, casos curiosos, orgulho capixaba, Desportiva, Rio Branco e capixabas no esporte.
- Política: quando toca segurança ou o dia a dia de forma concreta, ou quando tem nome conhecido do ES ou bastidor (secretariado,
  eleição, disputa). Sessão, projeto de lei e agenda, não.
- Notícia nacional: sempre depois de todas as do ES.
- A notícia vai ao ar no horário informado em "Vai ao ar". Deixe de fora o que já terá passado.
- Evite (vão só para o story): concursos, empregos, vagas, preços, impostos, economia, reforma tributária, sessões da Câmara,
  agenda de prefeito e governador, notas burocráticas, assuntos de nicho e o mesmo fato dos reels já postados, mesmo com outro título.
Responda em JSON:
- ids: os IDs, do melhor para o pior.
- servico: os IDs de serviço e agenda (vagas, cursos, concursos, vacinação, inscrições, preços).
- urgentes: fatos graves que acabaram de acontecer no ES. Na maioria das vezes a lista fica vazia.`,
    /** notícias que podem virar reel desta marca: o ES primeiro, com peso por tema; nacional só se for muito forte */
    async candidatos(sb, desde) {
      const { data, error } = await sb
        .from("articles")
        .select("id,title,subtitle,category,city,relevance,image_url,published_at,reel_status")
        .eq("status", "published")
        .eq("ai_generated", true)
        .not("image_url", "is", null)
        .gte("published_at", desde)
        .order("published_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      const nacional = (a) => a.category === "brasil";
      const peso = pesoMoqueca;
      return data
        .filter((a) => !a.reel_status)
        .filter((a) => !nacional(a) || (a.relevance ?? 0) >= 9)
        .sort((a, b) => peso(b) - peso(a) || b.published_at.localeCompare(a.published_at));
    },
    // legenda feita para a busca do Instagram: lugar e palavras-chave na frente; pede para mandar e para seguir
    legendaSystem: `Você escreve legendas de Reels do Instagram para o moqueca.news (@moqueca.es), perfil de notícias do Espírito Santo.
A busca do Instagram lê a legenda: o lugar e as palavras que alguém digitaria têm que vir logo no começo.
Formato obrigatório:
- 1ª linha: "📍 <Cidade> (ES) | " e o título curto da notícia com as palavras-chave (cidade, bairro, rodovia, assunto).
  Notícia nacional: "📍 Brasil | ". Sem cidade definida: "📍 Espírito Santo | ".
- Linha em branco, depois 2 frases curtas com o essencial (o que, onde, quando), só com fatos do texto, repetindo naturalmente a cidade e o assunto.
- Só quando for pedido: uma linha começando com "💬", com uma pergunta direta e neutra ao morador, que não insinue culpa, terminada em
  "Comenta aqui." (ex.: "💬 Você é a favor ou contra os shows na praia? Comenta aqui."). Sem esse pedido, não ponha pergunta.
- Linha em branco, depois uma frase começando com "📲 Manda pra quem", ligada ao assunto (ex.: "📲 Manda pra quem pega a Terceira Ponte todo dia.").
- Na linha seguinte, exatamente: "👉 Siga @moqueca.es e saiba antes de todo mundo o que acontece no ES."
- Linha em branco, depois: "Fonte: <nome do veículo>."
- Linha em branco, depois 6 a 8 hashtags sem acento: a cidade (ex.: #vilavelha #vitoriaes #serraes #cariacica #guarapari #linhares),
  o assunto (ex.: #transito #chuva #policia #concurso) e sempre #espiritosanto #capixaba #moquecanews.
Tom direto, informativo, sem sensacionalismo e sem caça-clique. Nunca mande clicar em link. Até 700 caracteres.`,
    // polêmica local puxa comentário e envio; com morte ou vítima, nunca pergunta
    legendaExtra: (a) =>
      perguntaMoqueca(a) ? "Esta é uma polêmica local: inclua a linha 💬 com a pergunta, terminada em \"Comenta aqui.\"" : "",
    chamadaCompartilhar: (a) =>
      `📲 Manda pra quem ${a.city ? `mora em ${a.city}` : "é do ES"} e precisa saber disso.\n👉 Siga @moqueca.es e saiba antes de todo mundo o que acontece no ES.`,
    siga: "👉 Siga @moqueca.es e saiba antes de todo mundo o que acontece no ES.",
    // Facebook Reels e YouTube Shorts: o nome da conta conectada no WoopSocial (variável do repositório); vazio = só Instagram
    cruzado: { FACEBOOK: process.env.WOOPSOCIAL_FB_MOQUECA, YOUTUBE: process.env.WOOPSOCIAL_YT_MOQUECA },
    legendaReserva: (a) => {
      const lugar = a.category === "brasil" ? "Brasil" : a.city ? `${a.city} (ES)` : "Espírito Santo";
      const tags = [a.city ? slugTag(a.city) : "", "espiritosanto", "capixaba", "noticiases", "moquecanews"];
      return `📍 ${lugar} | ${a.title}\n\n${a.subtitle}\n\n${perguntaMoqueca(a) ? "💬 O que você acha disso? Comenta aqui.\n\n" : ""}📲 Manda pra quem precisa saber disso.\n👉 Siga @moqueca.es e saiba antes de todo mundo o que acontece no ES.\n\nFonte: ${a.source_name ?? "veículo original"}.\n\n${[...new Set(tags.filter(Boolean))].map((t) => `#${t}`).join(" ")}`;
    },
  },

  correio: {
    id: "correio",
    nome: "Correio do Itabira",
    perfil: process.env.WOOPSOCIAL_IG_CORREIO || "correiodoitabira",
    // vão em todas as legendas, para o Instagram associar o perfil ao público de Cachoeiro e do Sul do ES
    hashtagsFixas: ["cachoeirodeitapemirim", "cachoeiro", "cachoeirense", "sulcapixaba", "espiritosanto"],
    colunas: { status: "correio_reel_status", post: "correio_reel_post_id", atualizado: "correio_reel_updated_at" },
    pastaSaida: "out/correio",
    // notícia local anda mais devagar: olha as últimas 30 horas
    janelaHoras: Number(process.env.CORREIO_WINDOW_HOURS) || 30,
    composicao: correioComposition,
    musicaVolume: 0.12,
    fotoPB: true,
    roteiroQuem:
      "Você roteiriza reels do Correio do Itabira, perfil de notícias de Cachoeiro de Itapemirim e do Sul do Espírito Santo, com cara de jornal impresso clássico. Tom sóbrio, verbo no presente. O cta final pede para mandar o vídeo a quem precisa saber, ligado ao assunto (ex.: 'Manda pra quem passa por ali.', 'Manda pra quem mora em Alegre.'), até 45 caracteres; nunca mande ler a matéria completa nem ir a outro site.",
    editoria: (a, categorias) => {
      if (a.city && !isCachoeiro(a.city)) return { name: "Sul do ES", color: "#9E2A1F" };
      const porCategoria = { politica: "Política", economia: "Economia", esportes: "Esporte", cultura: "Cultura" };
      return { name: porCategoria[a.category] ?? "Cidade", color: "#9E2A1F" };
    },
    rankSystem: `Você é o editor do Correio do Itabira, perfil de notícias no Instagram de Cachoeiro de Itapemirim e do Sul do Espírito Santo.
Escolha quais notícias viram Reel, em ordem de prioridade. O objetivo é ser o perfil que todo cachoeirense segue e comenta.
Ordem de prioridade (medida nos números do perfil, dez/2026):
1. Crime e polícia na região (típico de 600 views, o triplo do resto): emboscada, prisão, operação, apreensão, refém, caso que o bairro comenta.
2. Tragédia com gente da região, de preferência com nome: morte de alguém conhecido, pedido de doação de sangue ou de ajuda,
   desaparecimento, naufrágio, afogamento. São os reels que mais estouram (5 mil views).
3. Dinheiro público e conflito no município (o que mais se compartilha): Câmara contra prefeito, contas rejeitadas, CPI, cassação,
   obra parada, contrato, licitação suspeita, reajuste de IPTU ou tarifa, verba da enchente, investigação do MP ou do TCE.
4. Tempo só quando é extremo: desabrigados, cheia do Rio Itapemirim, alerta laranja ou vermelho, deslizamento.
5. Caso curioso de gente da região, orgulho cachoeirense, Estrela do Norte.
- Marataízes, Mimoso, Castelo, Vargem Alta, Itapemirim e as vizinhas rendem tanto quanto Cachoeiro: não descarte o Sul.
- Cachoeiro vem na frente; depois Marataízes, Itapemirim, Alegre, Castelo e as vizinhas.
- Só entram se não houver nada melhor: acidente sem morte, evento, show, festa, feira, curso, vaga, homenagem, anúncio de prefeitura.
- Previsão do tempo, frio, calor e nível do rio sem cheia rendem pouco: vão para o story (lista servico), não para o reel.
- NUNCA: política estadual ou nacional (governador, deputados, Assembleia, Brasília), mesmo que cite Cachoeiro. O perfil é só do Sul do ES.
- A notícia vai ao ar no horário informado em "Vai ao ar". Deixe de fora o que já terá passado (evento de ontem, vaga "desta quinta" na sexta, previsão vencida).
- Evite: agenda institucional e o mesmo fato dos reels já postados, mesmo com outro título ou de outra fonte.
Responda em JSON:
- ids: os IDs, do melhor para o pior.
- servico: os IDs de serviço e agenda (vagas de emprego, cursos, feiras, vacinação, eventos, shows, Carnaval, inscrições, homenagens,
  horário de atendimento, plano aprovado em conselho, previsão do tempo e nível do rio sem alerta). Esses vão só para o story.
  Alerta da Defesa Civil, cheia, enchente, ilhados e desabrigados NUNCA são serviço.
  Polêmica com dinheiro público ou conflito na Câmara/prefeitura NUNCA é serviço.
- urgentes: só fatos graves que acabaram de acontecer e mexem com a cidade agora (morte, enchente,
  alerta de temporal, incêndio, interdição, prisão de autoridade). Saem na hora, fora da grade. Na maioria das vezes a lista fica vazia.`,
    async candidatos(sb, desde) {
      const { data, error } = await sb
        .from("articles")
        .select("id,title,subtitle,category,city,relevance,image_url,created_at,status,correio_reel_status")
        .in("status", ["published", "correio"])
        .eq("ai_generated", true)
        .not("image_url", "is", null)
        .gte("created_at", desde)
        .order("created_at", { ascending: false })
        .limit(120);
      if (error) throw error;
      // fontes locais (status "correio"): vale cidade do Sul ou sem cidade; do Moqueca: só cidade do Sul
      // peso pelo que o perfil mostrou que rende (dez/2026): crime (típico de 618 views) e tragédia com gente sobem mais;
      // polêmica é a mais compartilhada; serviço (8 views) e tempo sem extremo (144) descem
      const peso = (a) =>
        (a.relevance ?? 0) +
        (isCachoeiro(a.city) || (a.status === "correio" && !a.city) ? 3 : 0) +
        (ehPolemica(a) ? 4 : 0) +
        (ehCrime(a) ? 5 : 0) +
        (ehTragedia(a) ? 3 : 0) +
        ((ehCrime(a) || ehTragedia(a)) && citaPessoa(a) ? 2 : 0) -
        (ehServico(a) ? 5 : 0) -
        (ehTempoComum(a) ? 4 : 0) -
        (ehAcidenteSemMorte(a) ? 2 : 0);
      return data
        .filter((a) => !a.correio_reel_status)
        .filter((a) => isSul(a.city) || (a.status === "correio" && !a.city && citaSul(`${a.title} ${a.subtitle}`)))
        // política estadual/nacional nunca, mesmo com cidade do Sul (ex.: governador homenageado em Cachoeiro)
        .filter((a) => !ehForaDaRegiao(a))
        .sort((a, b) => peso(b) - peso(a) || b.created_at.localeCompare(a.created_at));
    },
    legendaSystem: `Você escreve legendas de Reels do Instagram para o Correio do Itabira, perfil de notícias de Cachoeiro de Itapemirim e do Sul do ES.
O perfil tem cara de jornal impresso clássico: tom sóbrio e direto, verbo no presente, sem gírias.
Formato obrigatório:
- 1ª linha: a manchete em CAIXA-ALTA, sem emoji.
- Linha em branco, depois 1 a 2 frases com o essencial (o que, onde, quando), só com fatos do texto.
- Linha em branco, depois uma frase curta pedindo para mandar o vídeo a quem precisa saber, ligada ao assunto
  (ex.: "📲 Manda pra quem passa pela BR-101 todo dia.", "📲 Manda pra quem mora em Marataízes.").
- Na linha seguinte, exatamente: "👉 Siga @correiodoitabira e saiba o que acontece em Cachoeiro e no Sul do ES."
- Linha em branco, depois só: "Fonte: <nome do veículo>." Nunca mande ler a matéria em outro site nem cite link.
- Linha em branco, depois 4 a 6 hashtags sem acento, sempre com #cachoeirodeitapemirim #cachoeiro #sulcapixaba e a cidade da notícia.
- Notícia de dinheiro público ou conflito no município (Câmara, prefeitura, contas, verba, obra, MP, TCE): logo depois do
  resumo, uma linha com uma pergunta direta e neutra ao morador, que não insinue culpa, terminada em "Comenta aqui."
  (ex.: "💬 Você acha que esse dinheiro chegou a quem precisava? Comenta aqui."). Comentário é o que mais leva o reel adiante.
Além do 📲, do 👉 e do 💬, no máximo um emoji em todo o texto, e só se informar algo (⚠️ alerta, 🚧 obra). Nunca use caça-clique. Até 600 caracteres.`,
    // polêmica: a legenda pede comentário (dez/2026: 50 comentários em 57 mil views)
    legendaExtra: (a) =>
      ehPolemica(a) ? "Esta é uma notícia de dinheiro público ou conflito no município: inclua a linha 💬 com a pergunta, terminada em \"Comenta aqui.\"" : "",
    // compartilhar é o que mais faz um perfil pequeno crescer: toda legenda pede
    chamadaCompartilhar: (a) =>
      `📲 Manda pra quem ${a.city && !isCachoeiro(a.city) ? `mora em ${a.city}` : "é de Cachoeiro"} e precisa saber disso.\n${SIGA_CORREIO}`,
    siga: SIGA_CORREIO,
    legendaReserva: (a) => {
      const tags = ["cachoeirodeitapemirim", "cachoeiro", "sulcapixaba", "espiritosanto", a.city ? slugTag(a.city) : ""];
      return `${a.title.toUpperCase()}\n\n${a.subtitle}\n\n📲 Manda pra quem precisa saber disso.\n${SIGA_CORREIO}\n\nFonte: ${a.source_name ?? "veículo original"}.\n\n${[...new Set(tags.filter(Boolean))].map((t) => `#${t}`).join(" ")}`;
    },
  },
};

/**
 * Vargem Alta Agora (@vargemaltaagora): só Vargem Alta (ES), do centro aos distritos. Tom profissional e atual.
 * Identidade: verde-serra, manchete em serifa, ponto vermelho do "agora" (manual em vargem-alta-agora/manual.html).
 * As notícias vêm das fontes de VARGEM_SOURCES (src/lib/sources.ts) e de qualquer outra fonte que cite a cidade.
 */
MARCAS.vargem = {
  id: "vargem",
  nome: "Vargem Alta Agora",
  perfil: process.env.WOOPSOCIAL_IG_VARGEM || "vargemaltaagora",
  hashtagsFixas: ["vargemalta", "vargemaltaes", "sulcapixaba", "espiritosanto"],
  colunas: { status: "vargem_reel_status", post: "vargem_reel_post_id", atualizado: "vargem_reel_updated_at" },
  pastaSaida: "out/vargem",
  // cidade pequena: notícia de ontem ainda é novidade
  janelaHoras: Number(process.env.VARGEM_WINDOW_HOURS) || 36,
  musicaVolume: 0.07,
  fotoPB: false,
  roteiroQuem:
    "Você roteiriza reels do Vargem Alta Agora, perfil de notícias de Vargem Alta (ES). Tom profissional e atual. O cta final pede para mandar o vídeo a quem precisa saber, ligado ao assunto (ex.: 'Manda pra quem passa pela ES-164.'), até 45 caracteres; nunca mande ler a matéria nem ir a outro site.",
  editoria: (a) => {
    if (a.regiao || (a.city && !/vargem alta/i.test(a.city) && !ehDeVargem(a))) return { name: "Região", color: "#0F3B33" };
    if (ehCrime(a)) return { name: "Polícia", color: "#0F3B33" };
    if (CHUVA_VA.test(SEM_ACENTO(`${a.title} ${a.subtitle ?? ""}`))) return { name: "Clima", color: "#0F3B33" };
    const porCategoria = { politica: "Política", economia: "Economia", esportes: "Esporte", cultura: "Cultura", saude: "Saúde", educacao: "Educação" };
    return { name: porCategoria[a.category] ?? "Cidade", color: "#0F3B33" };
  },
  rankSystem: `Você é o editor do Vargem Alta Agora (@vargemaltaagora), perfil de notícias de Vargem Alta (ES) no Instagram.
Escolha quais notícias viram Reel, em ordem de prioridade. O objetivo é ser o perfil que todo morador de Vargem Alta segue.
- PRIMEIRO as notícias de Vargem Alta: da sede, de um distrito ou localidade, ou da ES-164 dentro do município.
- DEPOIS, para completar a grade, notícias da região que interessam a quem mora em Vargem Alta: cidades vizinhas (Cachoeiro,
  Castelo, Rio Novo do Sul, Itapemirim, Conceição do Castelo, Venda Nova, Domingos Martins, Alfredo Chaves, Iconha),
  ES-164, ES-482 e BR-101 no Sul, alertas de chuva que valem para a região. Na região, só fato forte: polícia, acidente grave,
  chuva, morte, serviço que afeta quem viaja ou trabalha lá, gente conhecida. Fato pequeno de bairro de outra cidade fica de fora.
- Prioridade: polícia e segurança, chuva e alertas da Defesa Civil, acidentes na ES-164 e nas estradas do município,
  dinheiro público e conflito na Câmara ou na prefeitura, gente da cidade (conquista, caso curioso, morte de alguém conhecido), esporte local.
- Depois: obras e serviços que mudam o dia a dia (estrada interditada, falta d'água, posto de saúde), eventos grandes (Expo Vargem Alta).
- NUNCA: política estadual ou nacional, mesmo que cite a cidade.
- A notícia vai ao ar no horário informado em "Vai ao ar". Deixe de fora o que já terá passado (evento de ontem, alerta vencido).
- Evite o mesmo fato dos reels já postados, mesmo com outro título ou de outra fonte.
Responda em JSON:
- ids: os IDs, do melhor para o pior (Vargem Alta primeiro, depois a região).
- servico: os IDs de serviço e agenda (vagas, cursos, vacinação, inscrições, programação de evento).
- urgentes: fatos graves que acabaram de acontecer na cidade. Na maioria das vezes a lista fica vazia.`,
  async candidatos(sb, desde) {
    const campos = "id,title,subtitle,category,city,relevance,image_url,created_at,status,source_name,vargem_reel_status";
    const base = () =>
      sb.from("articles").select(campos).in("status", ["published", "correio"]).eq("ai_generated", true).not("image_url", "is", null);
    const { data, error } = await base()
      .gte("created_at", desde)
      .or("city.ilike.%vargem alta%,title.ilike.%vargem alta%,subtitle.ilike.%vargem alta%,source_name.ilike.%vargem alta%,title.ilike.%jacigu%")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw error;
    const locais = data.filter((a) => !a.vargem_reel_status).filter((a) => !ehForaDaRegiao(a)).map((a) => ({ ...a, regiao: false }));

    // região: só do último dia, com nota boa, das cidades vizinhas ou das estradas que passam por Vargem Alta
    let regionais = [];
    if (process.env.VARGEM_REGIAO !== "0") {
      const ontem = new Date(Date.now() - 24 * 3600e3).toISOString();
      const filtro = [...VIZINHAS_VA.map((c) => `city.ilike.%${c}%`), "title.ilike.%es-164%", "title.ilike.%es-482%"].join(",");
      const r = await base().gte("created_at", ontem).gte("relevance", 6).or(filtro).order("created_at", { ascending: false }).limit(60);
      if (r.error) throw r.error;
      regionais = r.data
        .filter((a) => !a.vargem_reel_status && !ehDeVargem(a) && !ehForaDaRegiao(a))
        .filter((a) => !locais.some((l) => l.id === a.id))
        .map((a) => ({ ...a, regiao: true }));
    }
    // Vargem Alta sempre na frente; a região completa a grade
    const ordem = (x, y) => pesoVargem(y) - pesoVargem(x) || y.created_at.localeCompare(x.created_at);
    return [...locais.sort(ordem), ...regionais.sort(ordem)];
  },
  legendaSystem: `Você escreve legendas de Reels do Instagram para o Vargem Alta Agora (@vargemaltaagora), perfil de notícias de Vargem Alta (ES).
Tom profissional e atual: direto, verbo no presente, sem gíria. A busca do Instagram lê a legenda: o lugar e as palavras-chave vêm no começo.
Formato obrigatório:
- 1ª linha: "📍 <cidade> (ES) | " e o título curto com as palavras-chave (distrito, localidade, rodovia, assunto). A cidade é onde
  o fato aconteceu: "📍 Vargem Alta (ES)" para notícia da cidade; para notícia da região, a cidade dela (ex.: "📍 Castelo (ES)").
  Nunca diga que um fato de outra cidade foi em Vargem Alta.
- Linha em branco, depois 1 a 2 frases curtas com o essencial (o que, onde, quando), só com fatos do texto.
- Linha em branco, depois uma frase começando com "📲 Manda pra quem", ligada ao assunto (ex.: "📲 Manda pra quem passa pela ES-164.").
- Na linha seguinte, exatamente: "${SIGA_VARGEM}"
- Linha em branco, depois só: "Fonte: <nome do veículo>." Nunca mande ler a matéria em outro site nem cite link.
- Linha em branco, depois 4 a 6 hashtags sem acento, sempre com #vargemalta #vargemaltaes #sulcapixaba e o assunto.
Além do 📍, 📲 e 👉, no máximo um emoji, e só se informar algo (⚠️ alerta, 🚧 obra). Nunca use caça-clique. Até 600 caracteres.`,
  chamadaCompartilhar: () => `📲 Manda pra quem mora em Vargem Alta e precisa saber disso.\n${SIGA_VARGEM}`,
  siga: SIGA_VARGEM,
  // legenda sem IA (cota do Gemini esgotada): mesmo formato da legendaSystem
  legendaReserva: (a) => {
    const tags = ["vargemalta", "vargemaltaes", "sulcapixaba", "espiritosanto"];
    const lugar = a.city && !/vargem alta/i.test(a.city) ? a.city : "Vargem Alta";
    return `📍 ${lugar} (ES) | ${a.title}\n\n${a.subtitle ?? ""}\n\n📲 Manda pra quem mora em Vargem Alta e precisa saber disso.\n${SIGA_VARGEM}\n\nFonte: ${a.source_name ?? "veículo original"}.\n\n${tags.map((t) => `#${t}`).join(" ")}`;
  },
};

/**
 * Toda legenda sai com as hashtags fixas da marca (para o Instagram entender o público),
 * mesmo quando a IA esquece. Acrescenta só as que faltam, no fim.
 */
export function garantirHashtags(texto, marca) {
  const fixas = marca.hashtagsFixas ?? [];
  const tem = new Set((String(texto).match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => h.toLowerCase()));
  const faltam = fixas.filter((h) => !tem.has(`#${h}`.toLowerCase()));
  return faltam.length ? `${String(texto).trimEnd()}\n${faltam.map((h) => `#${h}`).join(" ")}` : String(texto);
}

/** Marca escolhida por --marca <id> (padrão: moqueca) */
export function marcaDosArgs(argv = process.argv) {
  const i = argv.indexOf("--marca");
  const id = i >= 0 ? argv[i + 1] : "moqueca";
  const m = MARCAS[id];
  if (!m) throw new Error(`Marca desconhecida: ${id}. Use: ${Object.keys(MARCAS).join(", ")}`);
  return m;
}

/** Argumentos sem as opções (para achar o id da notícia) */
export function semOpcoes(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (["--marca", "--script", "--video", "--formato"].includes(argv[i])) i++;
    else if (!argv[i].startsWith("--")) out.push(argv[i]);
  }
  return out;
}
