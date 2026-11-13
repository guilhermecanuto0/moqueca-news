import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getById } from "@/lib/db";
import { ArticleForm } from "../../ArticleForm";
import { ImportNotes } from "../../ImportLink";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const a = await getById((await params).id);
  if (!a) notFound();
  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="headline text-3xl font-extrabold mb-6">Editar notícia</h1>
      <ImportNotes />
      <ArticleForm article={a} />
    </div>
  );
}
