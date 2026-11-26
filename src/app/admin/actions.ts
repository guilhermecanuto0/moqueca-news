"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { login, logout, requireAdmin } from "@/lib/auth";
import { createArticle, deleteArticle, existingSourceUrls, getById, updateArticle, uploadPhoto } from "@/lib/db";
import { runIngest } from "@/lib/ingest";
import { rewriteWithAI } from "@/lib/ai";
import { classify } from "@/lib/classify";
import { BlockedError, downloadPhoto, niceHost, previewLink, type LinkPreview } from "@/lib/importer";
import { imageCredit } from "@/lib/sources";
import { slugify } from "@/lib/utils";
import { publishToInstagram } from "@/lib/social";
import { dispatchReel } from "@/lib/reels";
import { CATEGORY_SLUGS, type ArticleStatus, type CategorySlug } from "@/lib/types";

export async function loginAction(_prev: string | null, form: FormData): Promise<string | null> {
  const ok = await login(String(form.get("password") ?? ""));
  if (!ok) return "Senha incorreta";
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin");
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function setStatusAction(id: string, status: ArticleStatus) {
  await requireAdmin();
  await updateArticle(id, { status });
  refresh();
}

export async function toggleFeaturedAction(id: string) {
  await requireAdmin();
  const a = await getById(id);
  if (a) await updateArticle(id, { featured: !a.featured });
  refresh();
}

/** Publica a notícia no feed e nos stories do Instagram. Devolve uma mensagem para o painel. */
export async function instagramAction(id: string, alsoPublishSite = false): Promise<string> {
  await requireAdmin();
  let a = await getById(id);
  if (!a) return "Notícia não encontrada";
  if (alsoPublishSite && a.status !== "published") {
    a = await updateArticle(id, { status: "published" });
    refresh();
  }
  if (a.status !== "published") return "Publique a notícia no site antes de postar no Instagram";
  if (a.ig_posted_at) return "Esta notícia já foi postada no Instagram";
  try {
    const r = await publishToInstagram(a);
    try {
      await updateArticle(id, {
        ig_feed_post_id: r.feedPostId,
        ig_story_post_id: r.storyPostId,
        ig_posted_at: new Date().toISOString(),
      });
    } catch {
      /* colunas ig_* ainda não criadas (migration-003): segue sem registrar */
    }
    refresh();
    return `✓ Enviada para @${r.username}: post no feed + story. Aparece no Instagram em instantes.`;
  } catch (e) {
    return `Erro ao postar: ${(e as Error).message}`;
  }
}

/** Pede o reel ao GitHub Actions (gera o vídeo e posta nos Reels em ~3 a 5 min) */
export async function reelAction(id: string): Promise<string> {
  await requireAdmin();
  const a = await getById(id);
  if (!a) return "Notícia não encontrada";
  if (a.status !== "published") return "Publique a notícia no site antes de gerar o reel";
  if (a.reel_status === "postado") return "O reel desta notícia já foi postado";
  const recent = a.reel_updated_at && Date.now() - new Date(a.reel_updated_at).getTime() < 20 * 60 * 1000;
  if (a.reel_status === "gerando" && recent) return "O reel já está sendo gerado. Aguarde alguns minutos.";
  try {
    await dispatchReel(id);
  } catch (e) {
    return `Erro ao pedir o reel: ${(e as Error).message}`;
  }
  try {
    await updateArticle(id, { reel_status: "gerando", reel_updated_at: new Date().toISOString() });
  } catch {
    /* colunas de reel ainda não criadas (migration-004) */
  }
  refresh();
  return "✓ Reel em produção. Em 3 a 5 minutos ele aparece nos Reels do Instagram.";
}

export async function toggleBreakingAction(id: string) {
  await requireAdmin();
  const a = await getById(id);
  if (a) await updateArticle(id, { breaking: !a.breaking });
  refresh();
}

export async function deleteAction(id: string) {
  await requireAdmin();
  await deleteArticle(id);
  refresh();
}

export async function ingestAction(): Promise<string> {
  await requireAdmin();
  const r = await runIngest();
  refresh();
  const parts = [
    r.published
      ? `${r.published} notícia(s) publicada(s) automaticamente${r.created > r.published ? `, ${r.created - r.published} na fila de aprovação` : ""}`
      : `${r.created} nova(s) notícia(s) na fila de aprovação`,
  ];
  if (r.discarded) parts.push(`${r.discarded} descartada(s) por baixa relevância (veja em Rejeitadas)`);
  if (r.skipped) parts.push(`${r.skipped} já existiam ou eram antigas`);
  if (!r.aiEnabled) parts.push("IA desligada: textos entraram como rascunho bruto");
  if (r.errors.length) parts.push(`${r.errors.length} erro(s): ${r.errors.slice(0, 2).join("; ")}`);
  return parts.join(" · ");
}

export async function saveArticleAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const intent = String(form.get("intent") ?? "save");
  const category = String(form.get("category"));
  const fields = {
    title: String(form.get("title") ?? "").trim(),
    subtitle: String(form.get("subtitle") ?? "").trim(),
    body: String(form.get("body") ?? "").trim(),
    category: (CATEGORY_SLUGS.includes(category as CategorySlug) ? category : "espirito-santo") as CategorySlug,
    city: String(form.get("city") ?? "").trim() || null,
    tags: String(form.get("tags") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    image_url: String(form.get("image_url") ?? "").trim() || null,
    image_credit: String(form.get("image_credit") ?? "").trim() || null,
    featured: form.get("featured") === "on",
  };
  if (!fields.title) throw new Error("Título obrigatório");

  let articleId = id;
  if (id) {
    const current = await getById(id);
    await updateArticle(id, {
      ...fields,
      ...(intent === "publish" ? { status: "published" as const } : {}),
      // notícia já publicada que foi editada ganha o selo "Atualizado há..."
      ...(current?.status === "published" ? { updated_at: new Date().toISOString() } : {}),
    });
  } else {
    const created = await createArticle({
      ...fields,
      source_name: null,
      source_url: null,
      status: intent === "publish" ? "published" : "pending",
      ai_generated: false,
      relevance: null,
    });
    articleId = created.id;
  }
  refresh();
  const a = await getById(articleId);
  redirect(intent === "publish" && a ? `/noticia/${a.slug}` : `/admin?tab=${a?.status ?? "pending"}`);
}

// ---------------------------------------------------------------- importar por link

/** 1º passo: lê a página e devolve título, texto e as fotos candidatas (já medidas) */
export async function previewLinkAction(
  url: string,
): Promise<{ ok: true; preview: LinkPreview; duplicate: boolean } | { ok: false; error: string; blocked?: boolean }> {
  await requireAdmin();
  try {
    const preview = await previewLink(url);
    const duplicate = (await existingSourceUrls([preview.url, url.trim()])).size > 0;
    return { ok: true, preview, duplicate };
  } catch (e) {
    if (e instanceof BlockedError)
      return { ok: false, blocked: true, error: `${e.message} Copie o texto da matéria no site e cole abaixo que a IA reescreve do mesmo jeito.` };
    return { ok: false, error: `Não consegui abrir o link: ${(e as Error).message}` };
  }
}

/** 2º passo: reescreve com a IA, guarda a foto escolhida no nosso Storage e cria a notícia na fila */
export async function importLinkAction(input: {
  url: string;
  imageUrl: string | null;
  manualText?: string; // texto colado à mão (site bloqueou a leitura ou trouxe pouco texto)
  manualTitle?: string;
}): Promise<{ ok: true; id: string; notes: string[] } | { ok: false; error: string }> {
  await requireAdmin();
  const notes: string[] = [];
  const manual = input.manualText?.trim() ?? "";
  let p: LinkPreview;
  try {
    p = await previewLink(input.url);
    if (manual.length > p.text.length) p = { ...p, text: manual.slice(0, 9000) };
  } catch (e) {
    if (manual.length < 200) return { ok: false, error: `Não consegui abrir o link: ${(e as Error).message}` };
    let host: URL;
    try {
      host = new URL(input.url.trim());
    } catch {
      return { ok: false, error: "Link inválido" };
    }
    p = {
      url: host.toString(),
      title: input.manualTitle?.trim() || manual.split(/(?<=[.!?])\s/)[0].slice(0, 200),
      subtitle: "",
      siteName: niceHost(host),
      publishedAt: null,
      text: manual.slice(0, 9000),
      images: [],
      warnings: [],
    };
  }
  if ((await existingSourceUrls([p.url, input.url.trim()])).size) {
    return { ok: false, error: "Esta notícia já foi importada antes (procure nas abas do painel)." };
  }

  const sourceText = p.text.length >= 200 ? p.text : `${p.subtitle}\n\n${p.text}`;
  const item = {
    source: { name: p.siteName, url: p.url, region: "brasil" as const },
    title: p.title,
    link: p.url,
    summary: p.subtitle,
    contentHtml: "",
    publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
    image: input.imageUrl,
    feedCategories: [],
  };

  let ai = null;
  try {
    ai = await rewriteWithAI(item, sourceText);
  } catch (e) {
    notes.push(`A IA não respondeu (${(e as Error).message.slice(0, 80)}); entrou como rascunho bruto para você reescrever.`);
  }

  // foto: hospeda uma cópia no nosso Storage; se falhar, usa o link original
  let image_url: string | null = null;
  if (input.imageUrl) {
    try {
      const jpg = await downloadPhoto(input.imageUrl, p.url);
      image_url = await uploadPhoto(jpg, `${slugify(ai?.title ?? p.title).slice(0, 60)}-${Date.now().toString(36)}`);
    } catch (e) {
      notes.push(`Não consegui guardar uma cópia da foto (${(e as Error).message.slice(0, 80)}); usei o link original.`);
    }
    image_url ??= input.imageUrl;
  }

  const base = {
    image_url,
    image_credit: image_url ? imageCredit(p.siteName) : null,
    source_name: p.siteName,
    source_url: p.url,
    featured: false,
    status: "pending" as const,
  };

  let created;
  if (ai) {
    const body = ai.body_paragraphs.join("\n\n");
    const { category, relevance } = classify({ ...ai, sourceRegion: "brasil", text: `${ai.title}\n${ai.subtitle}\n${body}` });
    created = await createArticle({
      ...base,
      title: ai.title,
      subtitle: ai.subtitle,
      body,
      category,
      city: ai.city,
      tags: ai.tags,
      ai_generated: true,
      relevance,
    });
  } else {
    created = await createArticle({
      ...base,
      title: p.title,
      subtitle: p.subtitle,
      body: `${p.text || p.subtitle}\n\n[RASCUNHO BRUTO — reescreva com suas palavras antes de publicar. Fonte: ${p.siteName}]`,
      category: "brasil",
      city: null,
      tags: [],
      ai_generated: false,
      relevance: null,
    });
  }
  refresh();
  return { ok: true, id: created.id, notes };
}
