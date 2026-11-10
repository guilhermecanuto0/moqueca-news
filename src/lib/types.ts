export type ArticleStatus = "pending" | "published" | "rejected";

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
}

export type NewArticle = Omit<Article, "id" | "slug" | "created_at" | "published_at"> & {
  slug?: string;
};

export const CATEGORIES = [
  { slug: "espirito-santo", name: "Espírito Santo", color: "#c2410c" },
  { slug: "grande-vitoria", name: "Grande Vitória", color: "#b45309" },
  { slug: "interior", name: "Interior", color: "#15803d" },
  { slug: "politica", name: "Política", color: "#1d4ed8" },
  { slug: "economia", name: "Economia", color: "#0f766e" },
  { slug: "brasil", name: "Brasil", color: "#047857" },
  { slug: "esportes", name: "Esportes", color: "#7c3aed" },
  { slug: "cultura", name: "Cultura", color: "#be185d" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}
