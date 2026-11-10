"use client";

import { useEffect, useState } from "react";

import { FacebookIcon, LinkIcon, TelegramIcon, WhatsAppIcon, XIcon } from "./icons";

/** No celular: ícones redondos numa linha; no computador, WhatsApp com rótulo */
const circle =
  "inline-flex items-center justify-center size-10 rounded-full transition-transform hover:scale-105 shrink-0";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(`${title}\n\n${url}`);
  const u = encodeURIComponent(url);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* navegador sem permissão de cópia */
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider text-muted mr-1">Compartilhe</span>
      <a
        href={`https://wa.me/?text=${text}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full bg-[#25d366] text-[#0b1f2a] text-sm font-bold transition-transform hover:scale-105 shrink-0"
        aria-label="Compartilhar no WhatsApp"
      >
        <WhatsAppIcon />
        <span>WhatsApp</span>
      </a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer" className={`${circle} bg-[#1877f2] text-white`} aria-label="Compartilhar no Facebook" title="Facebook">
        <FacebookIcon />
      </a>
      <a href={`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${u}`} target="_blank" rel="noopener noreferrer" className={`${circle} bg-ink text-white ring-1 ring-white/15`} aria-label="Compartilhar no X" title="X">
        <XIcon />
      </a>
      <a href={`https://t.me/share/url?url=${u}&text=${encodeURIComponent(title)}`} target="_blank" rel="noopener noreferrer" className={`${circle} bg-[#229ed9] text-white`} aria-label="Compartilhar no Telegram" title="Telegram">
        <TelegramIcon />
      </a>
      <button onClick={copy} className={`${circle} border border-line bg-surface text-foreground`} aria-label="Copiar link" title={copied ? "Link copiado!" : "Copiar link"}>
        {copied ? <span className="text-sea-dark font-bold">✓</span> : <LinkIcon />}
      </button>
      {copied && <span className="text-xs text-sea-dark font-semibold">Copiado!</span>}
    </div>
  );
}

/** Conta uma visualização por sessão do navegador */
export function ViewTracker({ id }: { id: string }) {
  useEffect(() => {
    const key = `moqueca:viu:${id}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* navegação privada: conta mesmo assim */
    }
    fetch("/api/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
      keepalive: true,
    }).catch(() => {});
  }, [id]);
  return null;
}
