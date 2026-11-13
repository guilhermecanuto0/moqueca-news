"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { LinkPreview } from "@/lib/importer";
import { importLinkAction, previewLinkAction } from "./actions";

/** Colar o link de uma notícia de qualquer portal → escolher a foto → importar e reescrever */
export function ImportLink() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null); // url da foto, "" = sem foto
  const [custom, setCustom] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [manualText, setManualText] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const [importing, startImport] = useTransition();

  const fetchPreview = () =>
    startLoading(async () => {
      setError(null);
      setPreview(null);
      setBlocked(false);
      setManualText("");
      setManualTitle("");
      const r = await previewLinkAction(url);
      if (!r.ok) {
        setBlocked(!!r.blocked);
        return setError(r.error);
      }
      setPreview(r.preview);
      setDuplicate(r.duplicate);
      setChosen(r.preview.images[0]?.url ?? "");
      setCustom("");
    });

  const doImport = () =>
    startImport(async () => {
      setError(null);
      const imageUrl = custom.trim() || chosen || null;
      const r = await importLinkAction({ url: preview?.url ?? url, imageUrl, manualText, manualTitle });
      if (!r.ok) return setError(r.error);
      if (r.notes.length) sessionStorage.setItem("import-notes", r.notes.join("\n"));
      router.push(`/admin/editar/${r.id}`);
    });

  const reset = () => {
    setPreview(null);
    setUrl("");
    setError(null);
    setBlocked(false);
  };

  const pasteBox = (
    <div className="space-y-2">
      {blocked && (
        <input
          value={manualTitle}
          onChange={(e) => setManualTitle(e.target.value)}
          placeholder="Título da matéria"
          className="w-full h-10 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand"
        />
      )}
      <textarea
        value={manualText}
        onChange={(e) => setManualText(e.target.value)}
        rows={6}
        placeholder="Cole aqui o texto da matéria (selecione no site, copie e cole)"
        className="w-full rounded-lg border border-line bg-background p-3 text-sm outline-none focus:border-brand"
      />
    </div>
  );

  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5 mb-6">
      <h2 className="font-bold">Importar notícia por link</h2>
      <p className="text-sm text-muted mt-0.5">Cole o link de uma matéria de qualquer portal. A IA reescreve e a notícia entra na fila de aprovação.</p>
      <form
        className="mt-3 flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim()) fetchPreview();
        }}
      >
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://portal.com.br/noticia/..."
          className="flex-1 h-11 rounded-lg border border-line bg-background px-4 outline-none focus:border-brand"
        />
        <button disabled={loading} className="h-11 px-5 rounded-lg bg-sea-dark text-white font-semibold hover:opacity-90 disabled:opacity-60">
          {loading ? "Lendo a página…" : "Buscar"}
        </button>
      </form>
      {loading && <p className="text-xs text-muted mt-2">Abrindo a página e testando cada foto encontrada. Leva de 5 a 15 segundos.</p>}
      {error && <p className={`text-sm mt-3 ${blocked ? "text-amber-700 dark:text-amber-300" : "text-red-600"}`}>{error}</p>}

      {blocked && !preview && (
        <div className="mt-3 space-y-3">
          {pasteBox}
          <input
            type="url"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Link da foto (opcional): no site, clique com o botão direito na foto → Copiar endereço da imagem"
            className="w-full h-10 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand"
          />
          {custom && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={custom} alt="" referrerPolicy="no-referrer" className="h-28 rounded-lg object-cover" />
          )}
          <button
            type="button"
            onClick={doImport}
            disabled={importing || manualText.trim().length < 200}
            className="h-11 px-5 rounded-lg bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
          >
            {importing ? "Reescrevendo com IA…" : "Importar e reescrever"}
          </button>
        </div>
      )}

      {preview && (
        <div className="mt-5 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sea-dark">{preview.siteName}</p>
            <p className="font-semibold leading-snug">{preview.title}</p>
            {preview.subtitle && <p className="text-sm text-muted mt-1 line-clamp-2">{preview.subtitle}</p>}
            <p className="text-xs text-muted mt-1">{preview.text.length.toLocaleString("pt-BR")} caracteres de texto lidos</p>
          </div>

          {duplicate && <p className="text-sm text-amber-700 dark:text-amber-300">Esta notícia já foi importada antes. Procure nas abas do painel.</p>}
          {preview.warnings.map((w) => (
            <p key={w} className="text-sm text-amber-700 dark:text-amber-300">
              {w}
            </p>
          ))}
          {preview.text.length < 600 && pasteBox}

          <div>
            <p className="text-sm font-semibold mb-2">Foto da notícia</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {preview.images.map((img) => (
                <button
                  type="button"
                  key={img.url}
                  onClick={() => {
                    setChosen(img.url);
                    setCustom("");
                  }}
                  className={`text-left rounded-lg overflow-hidden border-2 ${
                    !custom && chosen === img.url ? "border-brand" : "border-transparent hover:border-line"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" referrerPolicy="no-referrer" className="aspect-[3/2] w-full object-cover bg-line" />
                  <span className="block px-2 py-1 text-[11px] text-muted">
                    {img.width}×{img.height} · {img.origin}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setChosen("");
                  setCustom("");
                }}
                className={`aspect-[3/2] rounded-lg border-2 text-sm text-muted ${
                  !custom && chosen === "" ? "border-brand" : "border-dashed border-line hover:border-muted"
                }`}
              >
                Sem foto
              </button>
            </div>
            <input
              type="url"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="…ou cole o link de outra imagem"
              className="mt-3 w-full h-10 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand"
            />
            {custom && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={custom} alt="" referrerPolicy="no-referrer" className="mt-2 h-28 rounded-lg object-cover" />
            )}
            <p className="text-xs text-muted mt-2">
              A foto escolhida é copiada para o nosso servidor (até 1600px) e recebe o crédito “Fonte: Reprodução {preview.siteName}”. Você pode
              ajustar o crédito na próxima tela.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={doImport}
              disabled={importing}
              className="h-11 px-5 rounded-lg bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
            >
              {importing ? "Reescrevendo com IA…" : "Importar e reescrever"}
            </button>
            <button type="button" onClick={reset} className="h-11 px-4 rounded-lg border border-line text-sm font-semibold hover:bg-line/40">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Na tela de edição: avisos que a importação deixou (IA fora do ar, foto não copiada…) */
export function ImportNotes() {
  const [notes, setNotes] = useState<string[]>([]);
  useEffect(() => {
    // lido depois da hidratação (sessionStorage não existe no servidor)
    try {
      const v = sessionStorage.getItem("import-notes");
      sessionStorage.removeItem("import-notes");
      if (v) setNotes(v.split("\n"));
    } catch {
      /* sem sessionStorage */
    }
  }, []);
  if (!notes.length) return null;
  return (
    <div className="mb-6 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-800 dark:text-amber-200 space-y-1">
      {notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
    </div>
  );
}
