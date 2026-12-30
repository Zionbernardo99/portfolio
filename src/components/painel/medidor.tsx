"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

/** A partir de quanto cada medidor fica amarelo e vermelho. */
export type Faixas = { alerta: number; erro: number };

const TONS = {
  ok: { texto: "Folgado", cor: "51 140 237", classe: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20" },
  alerta: { texto: "Atenção", cor: "251 179 21", classe: "bg-amber-400/10 text-amber-300 ring-amber-400/20" },
  erro: { texto: "No limite", cor: "220 60 61", classe: "bg-rose-400/10 text-rose-300 ring-rose-400/20" },
} as const;
type Nivel = keyof typeof TONS;

const nivel = (v: number, f: Faixas): Nivel => (v >= f.erro ? "erro" : v >= f.alerta ? "alerta" : "ok");
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** Sobe do zero até o valor em meio segundo; quem prefere menos movimento vê direto o final. */
function useContagem(alvo: number, duracao = 520) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let quadro = 0;
    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = parado ? 1 : Math.min(1, (agora - inicio) / duracao);
      setV(alvo * (1 - (1 - t) ** 3));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, duracao]);
  return v;
}

/**
 * Cartão de uso (processador, memória ou disco). A barra enche e muda de cor
 * ao passar de cada faixa; ao passar o mouse, mostra onde cada cor começa.
 */
export function Medidor({ titulo, valor, detalhe, faixas }: { titulo: string; valor: number | null; detalhe: string; faixas: Faixas }) {
  const raiz = useRef<HTMLDivElement>(null);
  const agora = useContagem(valor ?? 0);
  const final = valor === null ? null : nivel(valor, faixas);
  const atual = valor === null ? null : nivel(agora, faixas);
  const tom = final ? TONS[final] : null;

  function mover(e: PointerEvent) {
    const r = raiz.current?.getBoundingClientRect();
    if (!r) return;
    raiz.current!.style.setProperty("--pn-x", `${e.clientX - r.left}px`);
    raiz.current!.style.setProperty("--pn-y", `${e.clientY - r.top}px`);
  }

  return (
    <div
      ref={raiz}
      onPointerMove={mover}
      tabIndex={0}
      aria-label={valor === null ? `${titulo}: sem leitura` : `${titulo}: ${pct(valor)}, ${tom?.texto}. Amarelo a partir de ${faixas.alerta}%, vermelho a partir de ${faixas.erro}%.`}
      style={{ "--pn-cor": TONS[atual ?? "ok"].cor } as CSSProperties}
      className="pn-quadro pn-medidor rounded-2xl border border-borda bg-superficie/80 p-5 outline-none"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-suave">{titulo}</p>
        {tom && (
          <span key={final} className={`pn-medidor-estado inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tom.classe}`}>
            <span className="size-1.5 rounded-full bg-current" aria-hidden />
            {tom.texto}
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight text-texto" aria-hidden>
        {valor === null ? "Sem leitura" : pct(agora >= valor ? valor : Math.round(agora * 10) / 10)}
      </p>

      <div className="relative mt-3" aria-hidden>
        <div className="relative h-2 overflow-hidden rounded-full bg-[#338ced]/15">
          {valor !== null && valor > 0 && (
            <div className="absolute inset-0 origin-left" style={{ scale: `${Math.max(agora, 1.5) / 100} 1` }}>
              {(Object.keys(TONS) as Nivel[]).map((n) => (
                <span
                  key={n}
                  className="pn-medidor-cor absolute inset-0 rounded-full"
                  style={{ background: `rgb(${TONS[n].cor})`, opacity: atual === n ? 1 : 0 }}
                />
              ))}
            </div>
          )}
        </div>
        {/* Onde cada cor começa: aparece ao passar o mouse. */}
        {(["alerta", "erro"] as const).map((n) => (
          <span key={n} className="pn-medidor-marca absolute -top-1 h-4 w-px" style={{ left: `${faixas[n]}%`, background: `rgb(${TONS[n].cor})` }} />
        ))}
      </div>

      <div className="relative mt-2 h-4 text-xs">
        <p className="pn-medidor-detalhe absolute inset-0 truncate text-apagado">{detalhe}</p>
        <p className="pn-medidor-faixas absolute inset-0 truncate text-suave" aria-hidden>
          <span className="text-amber-300">amarelo</span> de {faixas.alerta}% · <span className="text-rose-300">vermelho</span> de {faixas.erro}%
        </p>
      </div>
    </div>
  );
}
