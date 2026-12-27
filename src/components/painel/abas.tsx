"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type Aba = { chave: string; rotulo: ReactNode; conteudo: ReactNode };

/**
 * Filtro que troca na hora, sem ir ao servidor: o conteúdo de cada aba já
 * vem pronto. O destaque desliza até a aba escolhida e o endereço da página
 * muda junto, para o F5 abrir no mesmo filtro.
 */
export function Abas({ abas, inicial, base, param }: { abas: Aba[]; inicial: string; base: string; param: string }) {
  const [ativa, setAtiva] = useState(abas.some((a) => a.chave === inicial) ? inicial : (abas[0]?.chave ?? ""));
  const barra = useRef<HTMLDivElement>(null);
  const [pilula, setPilula] = useState<{ x: number; y: number; w: number; h: number; pronta: boolean } | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const el = barra.current?.querySelector<HTMLElement>(`[data-aba="${CSS.escape(ativa)}"]`);
      if (!el) return;
      setPilula((p) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, pronta: p !== null }));
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [ativa]);

  function escolher(chave: string) {
    if (chave === ativa) return;
    setAtiva(chave);
    window.history.replaceState(null, "", chave ? `${base}?${param}=${encodeURIComponent(chave)}` : base);
  }

  const atual = abas.find((a) => a.chave === ativa) ?? abas[0];
  return (
    <>
      <div ref={barra} role="tablist" className="relative mb-6 flex flex-wrap gap-2">
        <span
          aria-hidden
          className="pn-pilula-aba"
          style={{
            translate: `${pilula?.x ?? 0}px ${pilula?.y ?? 0}px`,
            width: pilula?.w ?? 0,
            height: pilula?.h ?? 0,
            opacity: pilula ? 1 : 0,
            transitionDuration: pilula?.pronta ? undefined : "0s",
          }}
        />
        {abas.map((a) => (
          <button
            key={a.chave}
            type="button"
            role="tab"
            data-aba={a.chave}
            aria-selected={a.chave === ativa}
            onClick={() => escolher(a.chave)}
            className={`pn-apertar relative z-10 rounded-full px-3 py-1.5 text-sm ring-1 ring-inset ${
              a.chave === ativa ? "text-texto ring-transparent" : "text-suave ring-borda hover:text-texto"
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <div key={ativa} role="tabpanel" className="pn-troca">
        {atual?.conteudo}
      </div>
    </>
  );
}
