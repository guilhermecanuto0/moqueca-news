import Link from "next/link";
import { CATEGORIES, type Article } from "@/lib/types";
import { saveArticleAction } from "./actions";
import { SubmitButton } from "./client";

const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 outline-none focus:border-brand";

export function ArticleForm({ article }: { article?: Article }) {
  const a = article;
  return (
    <form action={saveArticleAction} className="space-y-5">
      <input type="hidden" name="id" value={a?.id ?? ""} />
      <Field label="Título">
        <textarea name="title" required rows={2} defaultValue={a?.title} className={`${input} headline text-xl font-bold`} />
      </Field>
      <Field label="Linha fina (subtítulo)">
        <textarea name="subtitle" rows={2} defaultValue={a?.subtitle} className={input} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Editoria">
          <select name="category" defaultValue={a?.category ?? "espirito-santo"} className={`${input} h-10`}>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cidade">
          <input name="city" defaultValue={a?.city ?? ""} placeholder="Ex.: Vila Velha" className={`${input} h-10`} />
        </Field>
      </div>
      <Field label="Texto (separe os parágrafos com uma linha em branco)">
        <textarea name="body" rows={16} defaultValue={a?.body} className={`${input} leading-relaxed`} />
      </Field>
      <Field label="Tags (separadas por vírgula)">
        <input name="tags" defaultValue={a?.tags.join(", ")} className={`${input} h-10`} />
      </Field>
      {a?.image_url && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={a.image_url} alt="Foto atual" className="w-full max-h-72 object-cover rounded-lg border border-line" />
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="URL da imagem (opcional)">
          <input name="image_url" defaultValue={a?.image_url ?? ""} className={`${input} h-10`} />
        </Field>
        <Field label="Crédito da imagem">
          <input name="image_credit" defaultValue={a?.image_credit ?? ""} placeholder="Foto: Fulano/Agência" className={`${input} h-10`} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="featured" defaultChecked={a?.featured} className="size-4 accent-[#ec3f97]" />
        Destacar na capa
      </label>
      {a?.source_url && (
        <p className="text-sm text-muted">
          Fonte original:{" "}
          <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="underline">
            {a.source_name}
          </a>
        </p>
      )}
      <div className="flex flex-wrap gap-2 pt-2">
        <SubmitButton name="intent" value="publish" className="h-11 px-5 rounded-lg bg-green-700 text-white font-semibold hover:bg-green-800">
          {a?.status === "published" ? "Salvar alterações" : "Salvar e publicar"}
        </SubmitButton>
        {a?.status !== "published" && (
          <SubmitButton name="intent" value="save" className="h-11 px-5 rounded-lg border border-line font-semibold hover:border-foreground">
            Salvar rascunho
          </SubmitButton>
        )}
        <Link href="/admin" className="h-11 px-5 inline-flex items-center text-muted hover:text-foreground">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold mb-1.5">{label}</span>
      {children}
    </label>
  );
}
