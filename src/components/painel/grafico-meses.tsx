"use client";

import { useState, type KeyboardEvent } from "react";

export type PontoMes = { mes: string; entrou: number; saiu: number; taxas: number };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmtCurto = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
/** Sempre sem sinal: o texto do lado diz se entrou ou saiu. */
const reais = (c: number, curto = false) => (curto && Math.abs(c) >= 100_000 ? fmtCurto : fmt).format(Math.abs(c) / 100);

const partes = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  return { a, m: m - 1 };
};

/**
 * Entrou e saiu em cada mês, numa escala só: o que entrou sobe da linha do
 * meio e o que saiu desce. A posição já diz qual é qual (não depende da cor).
 */
export function GraficoMeses({ meses }: { meses: PontoMes[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maxE = Math.max(0, ...meses.map((m) => m.entrou));
  const maxS = Math.max(0, ...meses.map((m) => m.saiu));
  const total = maxE + maxS;
  // Parte de cima proporcional ao maior que entrou: a mesma escala nos dois lados.
  const cima = total ? Math.min(Math.max((maxE / total) * 100, 12), 88) : 50;
  const escalaE = maxE ? maxE / (cima / 100) : 1;
  const escalaS = maxS ? maxS / ((100 - cima) / 100) : 1;
  const altura = (v: number, escala: number) => (v > 0 ? Math.max((v / escala) * 100, 1.5) : 0);

  const atual = ativo ?? meses.length - 1;
  const m = meses[atual];
  const { a, m: mi } = partes(m.mes);
  const saldo = m.entrou - m.saiu;

  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const passo = e.key === "ArrowLeft" ? -1 : 1;
    setAtivo(Math.min(meses.length - 1, Math.max(0, atual + passo)));
  }

  return (
    <div>
      {/* Mês escolhido (ou o atual): os números ficam sempre à vista, no celular também. */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
        <div>
          <p className="text-xs text-apagado">{ativo === null ? "Este mês" : "Mês escolhido"}</p>
          <p className="font-display text-lg font-semibold capitalize text-texto">
            {MESES_LONGOS[mi]} {a}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-[3px] bg-emerald-400" aria-hidden />
            <dt className="text-suave">Entrou</dt>
            <dd className="font-mono tabular-nums text-texto">{reais(m.entrou)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-[3px] bg-rose-400" aria-hidden />
            <dt className="text-suave">Saiu</dt>
            <dd className="font-mono tabular-nums text-texto">{reais(m.saiu)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-suave">Saldo</dt>
            <dd className={`font-mono tabular-nums ${saldo > 0 ? "text-emerald-300" : saldo < 0 ? "text-rose-300" : "text-suave"}`}>
              {saldo === 0 ? "empatado" : `${reais(saldo)} ${saldo > 0 ? "de lucro" : "no prejuízo"}`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative flex gap-2">
        {/* Régua: o maior valor de cada lado. */}
        <div className="hidden w-16 shrink-0 flex-col text-right font-mono text-[10px] text-apagado tabular-nums sm:flex" aria-hidden>
          <div style={{ height: `${cima}%` }} className="flex flex-col justify-between">
            <span>{maxE ? reais(maxE, true) : ""}</span>
            <span className="translate-y-1/2">R$ 0</span>
          </div>
          <div style={{ height: `${100 - cima}%` }} className="flex flex-col justify-end">
            <span>{maxS ? reais(maxS, true) : ""}</span>
          </div>
        </div>

        <div
          className="pn-meses relative h-52 flex-1 outline-none sm:h-60"
          tabIndex={0}
          role="group"
          aria-label="Entrou e saiu por mês. Use as setas para escolher o mês."
          onKeyDown={teclado}
          onPointerLeave={() => setAtivo(null)}
        >
          {/* Linha do zero */}
          <div className="pointer-events-none absolute inset-x-0 h-px bg-white/15" style={{ top: `${cima}%` }} aria-hidden />
          <div className="absolute inset-0 flex">
            {meses.map((p, i) => {
              const marcado = i === atual;
              return (
                <button
                  key={p.mes}
                  type="button"
                  tabIndex={-1}
                  aria-label={`${MESES_LONGOS[partes(p.mes).m]} ${partes(p.mes).a}: entrou ${reais(p.entrou)}, saiu ${reais(p.saiu)}`}
                  onPointerEnter={() => setAtivo(i)}
                  onFocus={() => setAtivo(i)}
                  onClick={() => setAtivo(i)}
                  data-marcado={marcado || undefined}
                  className="pn-mes group relative flex h-full flex-1 flex-col"
                  style={{ ["--i" as string]: i }}
                >
                  <span className="pn-mes-fundo absolute inset-x-[8%] inset-y-0 rounded-lg" aria-hidden />
                  <span className="relative flex w-full items-end justify-center" style={{ height: `${cima}%` }}>
                    <span
                      className="pn-barra-mes pn-barra-cima w-[56%] max-w-9 rounded-t-[4px] bg-emerald-400"
                      style={{ height: `${altura(p.entrou, escalaE)}%` }}
                    />
                  </span>
                  <span className="relative flex w-full items-start justify-center pt-px" style={{ height: `${100 - cima}%` }}>
                    <span
                      className="pn-barra-mes pn-barra-baixo w-[56%] max-w-9 rounded-b-[4px] bg-rose-400"
                      style={{ height: `${altura(p.saiu, escalaS)}%` }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Meses embaixo */}
      <div className="mt-2 flex gap-2" aria-hidden>
        <div className="hidden w-16 shrink-0 sm:block" />
        <div className="flex flex-1">
          {meses.map((p, i) => {
            const { a: ano, m: mes } = partes(p.mes);
            const mostrarAno = i === 0 || mes === 0;
            return (
              <span
                key={p.mes}
                className={`flex-1 text-center text-[10px] leading-tight sm:text-[11px] ${i === atual ? "font-medium text-texto" : "text-apagado"}`}
              >
                {MESES[mes]}
                <span className={`block text-[9px] sm:text-[10px] ${mostrarAno ? "" : "invisible"}`}>{String(ano).slice(2)}</span>
              </span>
            );
          })}
        </div>
      </div>

      <details className="pn-sanfona mt-4">
        <summary className="inline-flex cursor-pointer text-xs text-suave hover:text-texto">Ver em tabela</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="text-xs text-apagado">
              <tr>
                <th className="py-1.5 font-normal">Mês</th>
                <th className="py-1.5 text-right font-normal">Entrou</th>
                <th className="py-1.5 text-right font-normal">Saiu</th>
                <th className="py-1.5 text-right font-normal">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda font-mono tabular-nums">
              {[...meses].reverse().map((p) => {
                const { a: ano, m: mes } = partes(p.mes);
                const s = p.entrou - p.saiu;
                return (
                  <tr key={p.mes}>
                    <td className="py-1.5 font-sans capitalize text-suave">
                      {MESES_LONGOS[mes]} {ano}
                    </td>
                    <td className="py-1.5 text-right text-texto">{reais(p.entrou)}</td>
                    <td className="py-1.5 text-right text-texto">
                      {reais(p.saiu)}
                      {p.taxas > 0 && <span className="block text-[10px] text-apagado">{reais(p.taxas)} de taxas</span>}
                    </td>
                    <td className={`py-1.5 text-right ${s > 0 ? "text-emerald-300" : s < 0 ? "text-rose-300" : "text-suave"}`}>
                      {s === 0 ? "empatado" : `${reais(s)} ${s > 0 ? "lucro" : "prejuízo"}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
