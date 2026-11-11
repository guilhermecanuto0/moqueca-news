"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { ingestAction, instagramAction, loginAction, reelAction } from "./actions";

export function LoginForm() {
  const [error, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="password">
        Senha do painel
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoFocus
        className="w-full h-11 rounded-lg border border-line bg-surface px-4 outline-none focus:border-brand"
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <SubmitButton className="w-full h-11 rounded-lg bg-brand text-white font-semibold hover:bg-brand-dark">Entrar</SubmitButton>
    </form>
  );
}

export function IngestButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <button
        onClick={() =>
          start(async () => {
            setMsg(null);
            try {
              setMsg(await ingestAction());
            } catch (e) {
              setMsg(`Erro: ${(e as Error).message}`);
            }
          })
        }
        disabled={pending}
        className="h-10 px-4 rounded-lg bg-sea-dark text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Buscando e reescrevendo…" : "↻ Buscar notícias agora"}
      </button>
      {msg && <p className="text-xs text-muted max-w-sm sm:text-right">{msg}</p>}
    </div>
  );
}

export function SubmitButton({
  children,
  className,
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button name={name} value={value} disabled={pending} className={`${className} disabled:opacity-60`}>
      {children}
    </button>
  );
}

export function InstagramButton({
  id,
  label,
  approve = false,
  className,
}: {
  id: string;
  label: string;
  approve?: boolean;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        onClick={() =>
          start(async () => {
            setMsg(null);
            setMsg(await instagramAction(id, approve));
          })
        }
        disabled={pending}
        className={`${className} disabled:opacity-60`}
      >
        {pending ? "Gerando artes e postando…" : label}
      </button>
      {msg && <span className={`text-xs max-w-xs ${msg.startsWith("✓") ? "text-sea-dark" : "text-red-600"}`}>{msg}</span>}
    </span>
  );
}

export function ReelButton({ id, label, className }: { id: string; label: string; className?: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        onClick={() =>
          start(async () => {
            setMsg(null);
            setMsg(await reelAction(id));
          })
        }
        disabled={pending}
        className={`${className} disabled:opacity-60`}
      >
        {pending ? "Pedindo o reel…" : label}
      </button>
      {msg && <span className={`text-xs max-w-xs ${msg.startsWith("✓") ? "text-sea-dark" : "text-red-600"}`}>{msg}</span>}
    </span>
  );
}
