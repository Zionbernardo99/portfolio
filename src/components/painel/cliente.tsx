"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { Check, LoaderCircle } from "lucide-react";
import type { Estado } from "@/app/painel/acoes";
import { useJanela } from "./janela";

type Aviso = { id: number; tipo: "ok" | "erro"; texto: string; saindo: boolean };

/** Formulário que mostra o erro ou o "Salvo." que a ação devolve. */
export function FormAcao({
  acao,
  children,
  className,
  limparAoSalvar = false,
  fecharJanela = true,
}: {
  acao: (estado: Estado, dados: FormData) => Promise<Estado>;
  children: ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
  /** Dentro de uma janela: fecha ao salvar (padrão) ou continua aberta. */
  fecharJanela?: boolean;
}) {
  const [estado, enviar] = useActionState(acao, null);
  const ref = useRef<HTMLFormElement>(null);
  const janela = useJanela();

  // Cada resposta da ação vira um aviso novo (e anima de novo).
  const [visto, setVisto] = useState<Estado>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  if (estado !== visto) {
    setVisto(estado);
    // Dentro de uma janela, o "salvo" aparece fora dela, depois que ela fecha.
    const texto = estado?.erro ?? (janela && fecharJanela ? undefined : estado?.ok);
    setAviso(texto ? { id: (aviso?.id ?? 0) + 1, tipo: estado?.erro ? "erro" : "ok", texto, saindo: false } : null);
  }

  const tratado = useRef<Estado>(null);
  useEffect(() => {
    if (!estado?.ok || tratado.current === estado) return;
    tratado.current = estado;
    if (limparAoSalvar) ref.current?.reset();
    if (fecharJanela) janela?.concluir(estado.ok);
  }, [estado, limparAoSalvar, janela, fecharJanela]);

  // O "Salvo." some sozinho; o erro fica até a próxima tentativa.
  useEffect(() => {
    if (aviso?.tipo !== "ok" || aviso.saindo) return;
    const sair = setTimeout(() => setAviso((a) => (a && a.id === aviso.id ? { ...a, saindo: true } : a)), 2600);
    return () => clearTimeout(sair);
  }, [aviso]);
  useEffect(() => {
    if (!aviso?.saindo) return;
    const tirar = setTimeout(() => setAviso((a) => (a && a.id === aviso.id ? null : a)), 160);
    return () => clearTimeout(tirar);
  }, [aviso]);

  return (
    <form ref={ref} action={enviar} className={className}>
      {children}
      {aviso && (
        <p
          key={aviso.id}
          role={aviso.tipo === "erro" ? "alert" : "status"}
          data-saindo={aviso.saindo}
          className={`pn-aviso mt-2 flex items-center gap-1.5 text-sm ${
            aviso.tipo === "erro" ? "pn-aviso-erro text-rose-300" : "text-emerald-300"
          }`}
        >
          {aviso.tipo === "ok" && <Check className="size-3.5" aria-hidden />}
          {aviso.texto}
        </p>
      )}
    </form>
  );
}

/** Botão de enviar: troca o texto por um giro sem mudar de largura. */
export function Enviar({ children, className = "", pendente = "Salvando…" }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`pn-carregar ${className} aria-busy:opacity-100!`} disabled={pending} aria-busy={pending || undefined}>
      <span className="pn-carregar-texto inline-flex items-center gap-2">{children}</span>
      <span className="pn-carregar-giro" aria-hidden>
        <LoaderCircle className="size-4" />
      </span>
      {pending && <span className="sr-only">{pendente}</span>}
    </button>
  );
}

/** Botão comum de um formulário de ação, que avisa a linha enquanto roda. */
export function BotaoAcao({ children, className = "", title }: { children: ReactNode; className?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} title={title} disabled={pending} aria-busy={pending || undefined}>
      {children}
    </button>
  );
}

/** Bolinha de concluir a tarefa: enche e desenha o ✓ no clique. */
export function BotaoConcluir({ aberta, feita, titulo }: { aberta: boolean; feita: boolean; titulo: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      data-marcando={pending && aberta ? "true" : undefined}
      className={`pn-check relative mt-0.5 grid size-5 place-items-center rounded-full border before:absolute before:-inset-2.5 before:content-[''] ${
        feita
          ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-300"
          : "border-zinc-500 text-transparent hover:border-emerald-400 hover:text-emerald-300"
      }`}
      title={aberta ? "Marcar como feita" : "Reabrir"}
      aria-label={aberta ? `Marcar "${titulo}" como feita` : `Reabrir "${titulo}"`}
    >
      <Check className="size-3" />
    </button>
  );
}

/** Botão que pergunta antes de enviar o formulário (excluir, desconectar…). */
export function Confirmar({ pergunta, children, className = "" }: { pergunta: string; children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  const [aberta, setAberta] = useState(false);
  const janela = useRef<HTMLDialogElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const sim = pergunta.split(/[\s?]/)[0] || "Confirmar";
  const perigo = /^(Excluir|Desligar|Desconectar|Apagar)/.test(sim);

  useEffect(() => {
    if (aberta && janela.current && !janela.current.open) janela.current.showModal();
  }, [aberta]);
  // Fecha animando e só depois tira a janela da página.
  const fechar = () => janela.current?.close();
  const fechou = () => setTimeout(() => setAberta(false), 160);

  return (
    <>
      <button
        ref={botao}
        type="button"
        className={`pn-apertar ${className}`}
        disabled={pending}
        aria-busy={pending || undefined}
        data-excluindo={pending ? "true" : undefined}
        onClick={() => setAberta(true)}
      >
        {children}
      </button>
      {aberta &&
        createPortal(
          // Fica fora da linha: os botões da linha somem quando o mouse sai.
          <dialog
            ref={janela}
            onClose={fechou}
            className="pn-janela painel m-auto w-[min(92vw,400px)] rounded-2xl border border-borda bg-superficie p-0 text-texto shadow-2xl"
            onClick={(e) => e.target === janela.current && fechar()}
          >
            <div className="p-5">
              <p className="text-sm leading-relaxed text-texto">{pergunta}</p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={fechar}
                  className="pn-apertar rounded-xl border border-borda bg-white/[0.03] px-3 py-2 text-sm font-medium text-texto hover:bg-white/[0.07]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fechar();
                    botao.current?.form?.requestSubmit();
                  }}
                  className={`pn-apertar rounded-xl px-3 py-2 text-sm font-semibold text-white ${
                    perigo ? "bg-rose-500/90 hover:bg-rose-500" : "bg-gradient-to-r from-violeta to-ciano hover:opacity-90"
                  }`}
                >
                  {sim}
                </button>
              </div>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
