"use client";

import { useRef, useState, type PointerEvent, type KeyboardEvent } from "react";

export type PontoGrafico = { t: string; cpu: number | null; ram: number | null };

/** Cores validadas no fundo do painel (azul e laranja, seguras para daltonismo). */
const SERIES = [
  { chave: "cpu", nome: "Processador", cor: "#338ced" },
  { chave: "ram", nome: "Memória", cor: "#e76624" },
] as const;

const L = 1000;
const A = 200;
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const fmtPct = (v: number | null) => (v === null ? "sem leitura" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);

/** Liga os pontos; um buraco de mais de 30 minutos quebra a linha. */
function caminho(pontos: PontoGrafico[], chave: "cpu" | "ram", x: (i: number) => number) {
  let d = "";
  let antes: number | null = null;
  pontos.forEach((p, i) => {
    const v = p[chave];
    if (v === null) {
      antes = null;
      return;
    }
    const t = new Date(p.t).getTime();
    const novo = antes === null || t - antes > 30 * 60_000;
    d += `${novo ? "M" : "L"}${x(i).toFixed(1)},${(A - (v / 100) * A).toFixed(1)}`;
    antes = t;
  });
  return d;
}

export function GraficoVps({ pontos }: { pontos: PontoGrafico[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const inicio = new Date(pontos[0].t).getTime();
  const fim = Math.max(new Date(pontos[pontos.length - 1].t).getTime(), inicio + 1);
  const xDe = (t: string) => ((new Date(t).getTime() - inicio) / (fim - inicio)) * L;
  const x = (i: number) => xDe(pontos[i].t);

  function escolher(e: PointerEvent<HTMLDivElement>) {
    const r = area.current?.getBoundingClientRect();
    if (!r) return;
    const alvo = ((e.clientX - r.left) / r.width) * L;
    let melhor = 0;
    pontos.forEach((_, i) => {
      if (Math.abs(x(i) - alvo) < Math.abs(x(melhor) - alvo)) melhor = i;
    });
    setAtivo(melhor);
  }
  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const passo = e.key === "ArrowLeft" ? -1 : 1;
    setAtivo((a) => Math.min(pontos.length - 1, Math.max(0, (a ?? pontos.length - 1) + passo)));
  }

  const ultimo = pontos[pontos.length - 1];
  const p = ativo === null ? null : pontos[ativo];
  const posicao = p ? (x(ativo!) / L) * 100 : 0;
  // Nomes no fim das linhas, afastados se ficarem colados.
  const fins = SERIES.map((s) => ({ ...s, v: ultimo[s.chave] })).filter((s) => s.v !== null) as {
    chave: string;
    nome: string;
    cor: string;
    v: number;
  }[];
  const yFim = fins.map((s) => 100 - s.v);
  if (yFim.length === 2 && Math.abs(yFim[0] - yFim[1]) < 12) {
    const meio = (yFim[0] + yFim[1]) / 2;
    const [a, b] = yFim[0] < yFim[1] ? [0, 1] : [1, 0];
    yFim[a] = meio - 6;
    yFim[b] = meio + 6;
  }

  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-suave" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.chave} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ background: s.cor }} />
            {s.nome}
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="relative w-9 shrink-0 font-mono text-[10px] text-apagado" aria-hidden>
          {[100, 50, 0].map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - v}%` }}>
              {v}%
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 sm:pr-[7.5rem]">
          <div
            ref={area}
            role="img"
            tabIndex={0}
            aria-label="Uso do processador e da memória nas últimas 24 horas. Use as setas para ver cada horário."
            className="relative h-44 touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-violeta/40"
            onPointerMove={escolher}
            onPointerDown={escolher}
            onPointerLeave={() => setAtivo(null)}
            onKeyDown={teclado}
            onBlur={() => setAtivo(null)}
          >
            <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
              {[0, 50, 100].map((v) => (
                <line key={v} x1={0} x2={L} y1={A - (v / 100) * A} y2={A - (v / 100) * A} stroke="rgb(255 255 255 / 0.07)" vectorEffect="non-scaling-stroke" />
              ))}
              {SERIES.map((s) => (
                <path
                  key={s.chave}
                  d={caminho(pontos, s.chave, x)}
                  fill="none"
                  stroke={s.cor}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {/* Nome de cada linha no fim dela */}
            {fins.map((s, i) => (
              <span
                key={s.chave}
                className="pointer-events-none absolute left-full ml-2 hidden -translate-y-1/2 whitespace-nowrap text-[11px] text-suave sm:block"
                style={{ top: `${yFim[i]}%` }}
                aria-hidden
              >
                <span className="mr-1 inline-block size-1.5 rounded-full align-middle" style={{ background: s.cor }} />
                {s.nome} <span className="font-mono text-texto">{fmtPct(s.v)}</span>
              </span>
            ))}
            {p && (
              <>
                <span className="pointer-events-none absolute inset-y-0 w-px bg-white/25" style={{ left: `${posicao}%` }} aria-hidden />
                {SERIES.map((s) =>
                  p[s.chave] === null ? null : (
                    <span
                      key={s.chave}
                      className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-superficie"
                      style={{ left: `${posicao}%`, top: `${100 - p[s.chave]!}%`, background: s.cor }}
                      aria-hidden
                    />
                  ),
                )}
                <div
                  role="status"
                  className="pn-dica pointer-events-none absolute top-0 z-10 min-w-36 rounded-xl border border-borda bg-[#15151c] px-3 py-2 text-xs shadow-xl shadow-black/40"
                  style={posicao > 60 ? { right: `${100 - posicao}%`, marginRight: 10 } : { left: `${posicao}%`, marginLeft: 10 }}
                >
                  <p className="mb-1 font-medium text-texto">{fmtHora.format(new Date(p.t))}</p>
                  {SERIES.map((s) => (
                    <p key={s.chave} className="flex items-center justify-between gap-3 text-suave">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full" style={{ background: s.cor }} />
                        {s.nome}
                      </span>
                      <span className="font-mono text-texto">{fmtPct(p[s.chave])}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-apagado" aria-hidden>
            <span>{fmtHora.format(new Date(pontos[0].t))}</span>
            <span>agora</span>
          </div>
        </div>
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-suave hover:text-texto">Ver em tabela</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-borda">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-superficie text-apagado">
              <tr>
                <th className="px-3 py-1.5 font-medium">Horário</th>
                <th className="px-3 py-1.5 text-right font-medium">Processador</th>
                <th className="px-3 py-1.5 text-right font-medium">Memória</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda font-mono text-suave">
              {[...pontos].reverse().map((q) => (
                <tr key={q.t}>
                  <td className="px-3 py-1">{fmtHora.format(new Date(q.t))}</td>
                  <td className="px-3 py-1 text-right">{fmtPct(q.cpu)}</td>
                  <td className="px-3 py-1 text-right">{fmtPct(q.ram)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
