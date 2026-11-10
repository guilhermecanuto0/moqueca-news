"use client";

import { useEffect, useState } from "react";

const btn =
  "inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold transition-opacity hover:opacity-90";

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
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-muted mr-1">Compartilhe</span>
      <a
        href={`https://wa.me/?text=${text}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btn} bg-[#25d366] text-[#0b1f2a]`}
        aria-label="Compartilhar no WhatsApp"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.2Z" />
        </svg>
        WhatsApp
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btn} bg-[#1877f2] text-white`}
        aria-label="Compartilhar no Facebook"
      >
        Facebook
      </a>
      <a
        href={`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${u}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btn} bg-foreground text-white`}
        aria-label="Compartilhar no X"
      >
        X
      </a>
      <a
        href={`https://t.me/share/url?url=${u}&text=${encodeURIComponent(title)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btn} bg-[#229ed9] text-white`}
        aria-label="Compartilhar no Telegram"
      >
        Telegram
      </a>
      <button onClick={copy} className={`${btn} border border-line bg-surface text-foreground`}>
        {copied ? "✓ Link copiado" : "Copiar link"}
      </button>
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
