import { requireAdmin } from "@/lib/auth";
import { ArticleForm } from "../ArticleForm";

export default async function NewPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="headline text-3xl font-extrabold mb-6">Escrever notícia</h1>
      <ArticleForm />
    </div>
  );
}
