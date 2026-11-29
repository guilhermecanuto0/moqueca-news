/** "correio": coletada só para os reels do Correio do Itabira (nunca aparece no site) */
export type ArticleStatus = "pending" | "published" | "rejected" | "correio";

export interface Article {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  /** Parágrafos separados por linha em branco */
  body: string;
  category: CategorySlug;
  city: string | null;
  tags: string[];
  image_url: string | null;
  image_credit: string | null;
  source_name: string | null;
  source_url: string | null;
  status: ArticleStatus;
  featured: boolean;
  ai_generated: boolean;
  /** 0–10: quão relevante é para o leitor capixaba (preenchido pela IA) */
  relevance: number | null;
  created_at: string;
  published_at: string | null;
  /** Última edição de uma notícia já publicada */
  updated_at: string | null;
  views: number;
  /** Aparece na faixa URGENTE do topo */
  breaking: boolean;
  /** Publicações no Instagram (via WoopSocial) */
  ig_feed_post_id?: string | null;
  ig_story_post_id?: string | null;
  ig_posted_at?: string | null;
  /** Reel no Instagram (gerado no GitHub Actions com HyperFrames) */
  reel_status?: "gerando" | "postado" | "erro" | null;
  ig_reel_post_id?: string | null;
  reel_updated_at?: string | null;
}

export type NewArticle = Omit<
  Article,
  "id" | "slug" | "created_at" | "published_at" | "updated_at" | "views" | "breaking" | "ig_feed_post_id" | "ig_story_post_id" | "ig_posted_at"
  | "reel_status"
  | "ig_reel_post_id"
  | "reel_updated_at"
> & {
  slug?: string;
};

export const CATEGORIES = [
  { slug: "espirito-santo", name: "Espírito Santo", color: "#d61f7e" },
  { slug: "grande-vitoria", name: "Grande Vitória", color: "#0e8fa3" },
  { slug: "interior", name: "Interior", color: "#0b7a8a" },
  { slug: "politica", name: "Política", color: "#a3196a" },
  { slug: "economia", name: "Economia", color: "#0c6977" },
  { slug: "brasil", name: "Brasil", color: "#1f3a5f" },
  { slug: "esportes", name: "Esportes", color: "#c4247a" },
  { slug: "cultura", name: "Cultura", color: "#0a8496" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}
