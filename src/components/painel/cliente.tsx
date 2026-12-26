"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Estado } from "@/app/painel/acoes";

/** Formulário que mostra o erro ou o "Salvo." que a ação devolve. */
export function FormAcao({
  acao,
  children,
  className,
  limparAoSalvar = false,
}: {
  acao: (estado: Estado, dados: FormData) => Promise<Estado>;
  children: ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
}) {
  const [estado, enviar] = useActionState(acao, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok && limparAoSalvar) ref.current?.reset();
  }, [estado, limparAoSalvar]);
  return (
    <form ref={ref} action={enviar} className={className}>
      {children}
      {estado?.erro && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          {estado.erro}
        </p>
      )}
      {estado?.ok && (
        <p role="status" className="mt-2 text-sm text-emerald-300">
          {estado.ok}
        </p>
      )}
    </form>
  );
}

export function Enviar({ children, className, pendente = "Salvando…" }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendente : children}
    </button>
  );
}

/** Botão que pergunta antes de enviar o formulário (excluir, desconectar…). */
export function Confirmar({ pergunta, children, className }: { pergunta: string; children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(pergunta)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** Envia o formulário assim que o valor do select muda. */
export function SelectAuto(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
