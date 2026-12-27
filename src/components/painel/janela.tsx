"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";

type Contexto = { concluir: (texto: string) => void; fechar: () => void };
const JanelaCtx = createContext<Contexto | null>(null);

/** Dentro de uma janela, o formulário fecha a janela quando salva. */
export const useJanela = () => useContext(JanelaCtx);

type Aviso = { id: number; texto: string; saindo: boolean };

/** Botão que abre uma janela com um formulário dentro (nova tarefa, novo projeto…). */
export function JanelaForm({
  botao,
  classeBotao,
  titulo,
  sub,
  children,
}: {
  botao: ReactNode;
  classeBotao: string;
  titulo: string;
  sub?: string;
  children: ReactNode;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const fechar = useCallback(() => janela.current?.close(), []);
  const concluir = useCallback(
    (texto: string) => {
      fechar();
      setAviso((a) => ({ id: (a?.id ?? 0) + 1, texto, saindo: false }));
    },
    [fechar],
  );
  const contexto = useMemo(() => ({ concluir, fechar }), [concluir, fechar]);

  function abrir() {
    const j = janela.current;
    if (!j || j.open) return;
    j.showModal();
    j.querySelector<HTMLElement>("input:not([type=hidden]), textarea")?.focus();
  }

  // O aviso de "criado" fica um pouco na tela e sai animando.
  useEffect(() => {
    if (!aviso || aviso.saindo) return;
    const sair = setTimeout(() => setAviso((a) => (a && a.id === aviso.id ? { ...a, saindo: true } : a)), 2600);
    return () => clearTimeout(sair);
  }, [aviso]);
  useEffect(() => {
    if (!aviso?.saindo) return;
    const tirar = setTimeout(() => setAviso((a) => (a && a.id === aviso.id ? null : a)), 160);
    return () => clearTimeout(tirar);
  }, [aviso]);

  return (
    <JanelaCtx value={contexto}>
      <button type="button" onClick={abrir} className={classeBotao} aria-haspopup="dialog">
        {botao}
      </button>
      <dialog
        ref={janela}
        aria-label={titulo}
        className="pn-janela painel m-auto w-[min(94vw,520px)] rounded-2xl border border-borda bg-superficie p-0 text-texto shadow-2xl"
        onClick={(e) => e.target === janela.current && fechar()}
      >
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-texto">{titulo}</h2>
              {sub && <p className="mt-0.5 text-sm text-suave">{sub}</p>}
            </div>
            <button
              type="button"
              onClick={fechar}
              aria-label="Fechar"
              className="pn-icone -mt-1 -mr-1 grid size-9 place-items-center rounded-xl text-suave hover:bg-white/[0.07] hover:text-texto"
            >
              <X className="size-4" />
            </button>
          </div>
          {children}
        </div>
      </dialog>
      {aviso &&
        createPortal(
          <div className="painel pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
            <p
              key={aviso.id}
              role="status"
              data-saindo={aviso.saindo}
              className="pn-aviso-solto flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-[#15151c] px-4 py-2.5 text-sm font-medium text-emerald-300 shadow-2xl shadow-black/50"
            >
              <Check className="size-4" aria-hidden />
              {aviso.texto}
            </p>
          </div>,
          document.body,
        )}
    </JanelaCtx>
  );
}

/** "Cancelar" de dentro da janela. */
export function FecharJanela({ children, className = "" }: { children: ReactNode; className?: string }) {
  const janela = useJanela();
  return (
    <button type="button" onClick={() => janela?.fechar()} className={className}>
      {children}
    </button>
  );
}
