"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "moqueca:cookies-ok";

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(localStorage.getItem(KEY) !== "1");
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4">
      <div className="max-w-3xl mx-auto rounded-xl bg-foreground text-white/90 shadow-2xl p-4 sm:flex items-center gap-4">
        <p className="text-sm leading-relaxed flex-1">
          Usamos tecnologias que respeitam sua privacidade para medir a audiência e melhorar o site. Saiba mais na nossa{" "}
          <Link href="/privacidade" className="underline text-sea">
            Política de Privacidade
          </Link>
          .
        </p>
        <button
          onClick={() => {
            try {
              localStorage.setItem(KEY, "1");
            } catch {
              /* ignora */
            }
            setShow(false);
          }}
          className="mt-3 sm:mt-0 h-10 px-5 rounded-lg bg-brand text-white font-semibold hover:bg-brand-dark shrink-0"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
