import { randomUUID } from "crypto";
import type { Article, CategorySlug } from "./types";
import { slugify } from "./utils";

/**
 * Notícias FICTÍCIAS usadas só no modo demonstração (sem Supabase),
 * para o layout ter conteúdo. Nada aqui é publicado em produção.
 */
type SeedItem = {
  title: string;
  subtitle: string;
  body: string[];
  category: CategorySlug;
  city?: string;
  tags: string[];
  hoursAgo: number;
  featured?: boolean;
  status?: "published" | "pending";
};

const ITEMS: SeedItem[] = [
  {
    title: "Terceira Ponte terá faixa exclusiva para ônibus nos horários de pico a partir de dezembro",
    subtitle: "Medida em teste promete reduzir em até 15 minutos o tempo de viagem entre Vitória e Vila Velha",
    body: [
      "A travessia entre Vitória e Vila Velha deve ganhar uma faixa exclusiva para o transporte coletivo nos horários de maior movimento, segundo o plano apresentado nesta semana para o sistema Transcol.",
      "O teste deve durar 90 dias. Durante o período, técnicos vão medir o tempo de viagem dos ônibus e o impacto no trânsito dos demais veículos.",
      "Motoristas de aplicativo e taxistas não poderão usar a faixa. A fiscalização será feita por câmeras instaladas nas duas cabeceiras da ponte.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "grande-vitoria",
    city: "Vitória",
    tags: ["Terceira Ponte", "Transcol", "mobilidade"],
    hoursAgo: 1,
    featured: true,
  },
  {
    title: "Festival de moqueca reúne 40 paneleiras e chefs na Praça do Papa neste fim de semana",
    subtitle: "Evento gratuito celebra a culinária capixaba com aulas, música ao vivo e feira das panelas de barro",
    body: [
      "A Praça do Papa, em Vitória, recebe neste fim de semana um festival dedicado à moqueca capixaba, com a participação de paneleiras de Goiabeiras e chefs de restaurantes do Estado.",
      "A programação inclui aulas abertas, apresentações de congo e uma feira com as tradicionais panelas de barro, patrimônio cultural imaterial do Brasil.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "cultura",
    city: "Vitória",
    tags: ["moqueca", "paneleiras", "gastronomia"],
    hoursAgo: 3,
    featured: true,
  },
  {
    title: "Porto de Vitória bate recorde de movimentação de contêineres em outubro",
    subtitle: "Alta foi puxada por exportação de café e rochas ornamentais, segundo a administração portuária",
    body: [
      "O complexo portuário de Vitória registrou em outubro o maior volume mensal de contêineres de sua história recente, impulsionado principalmente pelas exportações de café conilon e rochas ornamentais.",
      "Representantes do setor avaliam que a melhora no acesso rodoviário e a ampliação do horário de operação ajudaram no resultado.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "economia",
    city: "Vitória",
    tags: ["porto", "exportação", "café"],
    hoursAgo: 5,
    featured: true,
  },
  {
    title: "Chuva forte deixa ruas alagadas em Cachoeiro de Itapemirim e Defesa Civil emite alerta",
    subtitle: "Previsão indica mais 48 horas de instabilidade no Sul do Estado",
    body: [
      "Moradores de Cachoeiro de Itapemirim enfrentaram alagamentos em diversos bairros após a chuva forte da madrugada.",
      "A Defesa Civil orienta que a população evite áreas de encosta e acompanhe os alertas enviados por SMS para o número 40199.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "interior",
    city: "Cachoeiro de Itapemirim",
    tags: ["chuva", "Defesa Civil", "Sul do ES"],
    hoursAgo: 2,
  },
  {
    title: "Assembleia Legislativa aprova projeto que amplia passe livre estudantil no ES",
    subtitle: "Texto segue agora para sanção do governador",
    body: [
      "Os deputados estaduais aprovaram em votação nesta terça-feira o projeto que amplia o número de estudantes beneficiados pelo passe livre no transporte intermunicipal.",
      "A estimativa é que a medida beneficie estudantes de baixa renda de todas as regiões do Estado.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "politica",
    city: "Vitória",
    tags: ["Ales", "educação", "transporte"],
    hoursAgo: 4,
  },
  {
    title: "Desportiva e Rio Branco fazem clássico decisivo no domingo pelo Capixabão",
    subtitle: "Vencedor garante vaga antecipada na semifinal do estadual",
    body: [
      "O clássico entre Desportiva Ferroviária e Rio Branco promete casa cheia no domingo, valendo vaga antecipada na fase final do Campeonato Capixaba.",
      "Os ingressos começam a ser vendidos nesta quarta-feira nas bilheterias e pela internet.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "esportes",
    city: "Cariacica",
    tags: ["Capixabão", "Desportiva", "Rio Branco"],
    hoursAgo: 6,
  },
  {
    title: "Vila Velha inicia obras de nova ciclovia ligando a Praia da Costa a Itapuã",
    subtitle: "Trecho de 4 km deve ficar pronto no primeiro semestre do próximo ano",
    body: [
      "A Prefeitura de Vila Velha iniciou as obras de uma ciclovia de 4 quilômetros na orla.",
      "O projeto inclui iluminação em LED, bicicletários e pontos de hidratação.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "grande-vitoria",
    city: "Vila Velha",
    tags: ["ciclovia", "orla", "obras"],
    hoursAgo: 8,
  },
  {
    title: "Produtores de café conilon do Norte capixaba esperam safra 10% maior",
    subtitle: "Chuvas regulares no período de florada animam cooperativas de Linhares e São Gabriel da Palha",
    body: [
      "As cooperativas do Norte do Espírito Santo projetam uma safra de café conilon cerca de 10% maior no próximo ciclo.",
      "O Estado é o maior produtor de conilon do país.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "economia",
    city: "Linhares",
    tags: ["café", "agro", "Norte do ES"],
    hoursAgo: 10,
  },
  {
    title: "Governo federal anuncia novo calendário de pagamento de benefícios sociais",
    subtitle: "Mudança vale a partir do próximo mês e segue o final do NIS",
    body: [
      "O governo federal divulgou o novo calendário de pagamentos de programas sociais, que passa a valer no próximo mês.",
      "Os pagamentos seguem escalonados de acordo com o último dígito do Número de Identificação Social (NIS).",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "brasil",
    tags: ["benefícios", "governo federal"],
    hoursAgo: 7,
  },
  {
    title: "Domingos Martins recebe festival de inverno com programação gratuita",
    subtitle: "Shows, gastronomia e feira de artesanato movimentam a região serrana",
    body: [
      "A cidade de Domingos Martins se prepara para receber milhares de visitantes no festival de inverno.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "cultura",
    city: "Domingos Martins",
    tags: ["festival", "região serrana", "turismo"],
    hoursAgo: 12,
  },
  {
    title: "Serra ganha nova unidade de saúde com atendimento até as 22h",
    subtitle: "Unidade em Laranjeiras deve atender cerca de 30 mil moradores",
    body: [
      "Uma nova unidade de saúde com horário estendido começou a funcionar no município da Serra.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "espirito-santo",
    city: "Serra",
    tags: ["saúde", "Serra"],
    hoursAgo: 9,
  },
  {
    title: "Inflação desacelera e juros podem cair no próximo encontro do Copom, dizem analistas",
    subtitle: "Mercado revisa projeções após dado abaixo do esperado",
    body: [
      "Economistas revisaram para baixo as projeções de inflação para o ano após a divulgação do índice oficial do mês.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "brasil",
    tags: ["inflação", "juros", "Copom"],
    hoursAgo: 14,
  },
  // ---- fila de aprovação (pendentes)
  {
    title: "Guarapari deve receber 500 mil turistas na temporada de verão, estima setor hoteleiro",
    subtitle: "Ocupação para o réveillon já passa de 70%",
    body: [
      "O setor hoteleiro de Guarapari projeta uma das maiores temporadas dos últimos anos.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "espirito-santo",
    city: "Guarapari",
    tags: ["turismo", "verão"],
    hoursAgo: 0.3,
    status: "pending",
  },
  {
    title: "Ufes abre inscrições para cursinho pré-vestibular gratuito",
    subtitle: "São 600 vagas para estudantes de escolas públicas",
    body: [
      "A Universidade Federal do Espírito Santo abriu inscrições para o cursinho pré-vestibular gratuito.",
      "Este é um texto de demonstração do moqueca.news.",
    ],
    category: "espirito-santo",
    city: "Vitória",
    tags: ["Ufes", "educação"],
    hoursAgo: 0.6,
    status: "pending",
  },
];

export function seedArticles(): Article[] {
  const now = Date.now();
  return ITEMS.map((it) => {
    const date = new Date(now - it.hoursAgo * 3600_000).toISOString();
    const status = it.status ?? "published";
    return {
      id: randomUUID(),
      slug: slugify(it.title),
      title: it.title,
      subtitle: it.subtitle,
      body: it.body.join("\n\n"),
      category: it.category,
      city: it.city ?? null,
      tags: it.tags,
      image_url: null,
      image_credit: null,
      source_name: "Conteúdo de demonstração",
      source_url: null,
      status,
      featured: !!it.featured,
      ai_generated: false,
      relevance: null,
      created_at: date,
      published_at: status === "published" ? date : null,
      updated_at: null,
      views: Math.round(Math.random() * 500),
      breaking: false,
    };
  });
}
