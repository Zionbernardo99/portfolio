"use client";

import { useId, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { COOKIE_RECOLHIDOS } from "./recolhidos";

function guardar(id: string, fechado: boolean) {
  const atual = new Set(
    (document.cookie.match(new RegExp(`(?:^|; )${COOKIE_RECOLHIDOS}=([^;]*)`))?.[1] ?? "")
      .split(".")
      .filter(Boolean),
  );
  if (fechado) atual.add(id);
  else atual.delete(id);
  document.cookie = `${COOKIE_RECOLHIDOS}=${[...atual].join(".")}; path=/painel; max-age=31536000; samesite=lax`;
}

/**
 * Bloco com título e um botãozinho para recolher. Lembra o que ficou
 * recolhido (num cookie, para a página já vir certa do servidor).
 */
export function Secao({
  id,
  titulo,
  acao,
  quantos,
  cartao = false,
  fechado = false,
  children,
}: {
  id: string;
  titulo: ReactNode;
  acao?: ReactNode;
  quantos?: number;
  cartao?: boolean;
  fechado?: boolean;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(!fechado);
  const conteudo = useId();
  const trocar = () => {
    setAberto((a) => {
      guardar(id, a);
      return !a;
    });
  };
  const nome = typeof titulo === "string" ? titulo : "a seção";

  return (
    <section
      data-aberto={aberto ? "" : undefined}
      className={`pn-secao ${cartao ? "rounded-2xl border border-borda bg-superficie/80 p-5" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 font-display text-base font-semibold text-texto">
          <span className="truncate">{titulo}</span>
          {quantos !== undefined && (
            <span className="pn-secao-quantos rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-normal text-suave" aria-hidden={aberto}>
              {quantos}
            </span>
          )}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          <span className="pn-secao-acao">{acao}</span>
          <button
            type="button"
            onClick={trocar}
            aria-expanded={aberto}
            aria-controls={conteudo}
            aria-label={aberto ? `Recolher ${nome}` : `Abrir ${nome}`}
            title={aberto ? "Recolher" : "Abrir"}
            className="pn-icone grid size-7 place-items-center rounded-lg text-apagado hover:bg-white/[0.07] hover:text-texto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
          >
            <ChevronDown className="pn-secao-seta size-4" aria-hidden />
          </button>
        </div>
      </div>
      <div id={conteudo} className="pn-secao-conteudo" inert={!aberto}>
        <div className="pt-3">{children}</div>
      </div>
    </section>
  );
}

/** Pinta o elemento com as cores da marca e faz o brilho seguir o mouse. */
export function estiloMarca(cores: string[]): CSSProperties {
  const c1 = cores[0] ?? "#8b5cf6";
  const c2 = cores[1] ?? c1;
  const c3 = cores[2] ?? c2;
  return { "--pn-c1": c1, "--pn-c2": c2, "--pn-c3": c3 } as CSSProperties;
}

export function seguirMouse(e: PointerEvent<HTMLElement>) {
  if (e.pointerType === "touch") return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--pn-x", `${e.clientX - r.left}px`);
  el.style.setProperty("--pn-y", `${e.clientY - r.top}px`);
}

/** Grupo de pendências de um projeto, recolhível e nas cores dele. */
export function GrupoMarca({ cores, desligado, children }: { cores: string[]; desligado?: boolean; children: ReactNode }) {
  return (
    <details open onPointerMove={seguirMouse} style={estiloMarca(cores)} data-desligado={desligado || undefined} className="pn-sanfona pn-grupo pn-marca rounded-2xl border border-borda bg-superficie/80">
      {children}
    </details>
  );
}

/** Cartão qualquer nas cores da marca (ex.: repositórios). */
export function CaixaMarca({
  cores,
  desligado,
  className = "",
  children,
}: {
  cores: string[];
  desligado?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <li onPointerMove={seguirMouse} style={estiloMarca(cores)} data-desligado={desligado || undefined} className={`pn-marca rounded-2xl border border-borda bg-superficie/80 ${className}`}>
      {children}
    </li>
  );
}
