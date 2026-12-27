"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";

// Quadro de número da visão geral: entra em cascata, conta até o valor,
// tem um brilho na cor do quadro que segue o mouse e leva para a lista certa.
export function Quadro({
  valor,
  texto,
  icone,
  tom,
  cor,
  href,
  alerta = false,
}: {
  valor: number;
  texto: string;
  icone: ReactNode;
  tom: string;
  cor: string; // "r g b" da cor do quadro
  href: string;
  alerta?: boolean;
}) {
  const numero = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = numero.current;
    if (!el) return;
    el.dataset.pronto = "";
    if (valor <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duracao = 500;
    let inicio = 0;
    let quadro = 0;
    el.textContent = "0";
    const passo = (agora: number) => {
      if (!inicio) inicio = agora;
      const t = Math.min(1, (agora - inicio) / duracao);
      el.textContent = String(Math.round(valor * (1 - (1 - t) ** 3)));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      el.textContent = String(valor);
    };
  }, [valor]);

  function mover(e: PointerEvent<HTMLAnchorElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--pn-x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--pn-y", `${e.clientY - r.top}px`);
  }

  return (
    <Link
      href={href}
      onPointerMove={mover}
      aria-label={`${valor} ${texto}`}
      style={{ "--pn-cor": cor } as CSSProperties}
      className="pn-quadro flex items-center gap-4 rounded-2xl border border-borda bg-superficie/80 p-4 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
    >
      <span className={`pn-quadro-icone relative grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] ${tom}`}>
        {alerta && <span aria-hidden className="pn-quadro-alerta absolute inset-0 rounded-xl" />}
        {icone}
      </span>
      <span aria-hidden className="relative">
        <span ref={numero} className="pn-contador block font-display text-2xl font-semibold leading-none tabular-nums">
          {valor}
        </span>
        <span className="mt-1 block text-xs text-suave">{texto}</span>
      </span>
    </Link>
  );
}
