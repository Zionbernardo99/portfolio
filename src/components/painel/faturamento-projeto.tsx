import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronsDown,
  Receipt,
  Repeat,
} from "lucide-react";
import type {
  faturamentoDoProjeto,
  Gasto,
  Recebimento,
} from "@/painel/dinheiro";
import { reais } from "./dinheiro";
import { Recolhivel } from "./recolhivel";
import { dataCurta } from "./ui";

/** Quantas linhas aparecem antes de precisar rolar. */
const VISIVEIS = 5;

/** A lista mostra 5 e rola para o resto, avisando quantos têm embaixo. */
function Rolagem({ quantos, children }: { quantos: number; children: ReactNode }) {
  if (quantos <= VISIVEIS) return <ul className="-mx-2.5">{children}</ul>;
  return (
    <>
      <ul className="pn-rolar -mx-2.5 overflow-y-auto overscroll-contain" tabIndex={0} aria-label={`Lista com ${quantos} itens, role para ver todos`}>
        {children}
      </ul>
      <p className="mt-1 flex items-center gap-1 px-0 text-[11px] text-apagado">
        <ChevronsDown className="size-3" aria-hidden /> Mais {quantos - VISIVEIS} para baixo
      </p>
    </>
  );
}

type Conta = Awaited<ReturnType<typeof faturamentoDoProjeto>>;

function Saldo({ centavos }: { centavos: number }) {
  if (centavos === 0)
    return (
      <span className="font-display text-xl font-semibold text-suave">
        Empatado
      </span>
    );
  const lucro = centavos > 0;
  return (
    <span
      className={`font-display text-xl font-semibold tracking-tight ${lucro ? "text-emerald-300" : "text-rose-300"}`}
    >
      <span className="tabular-nums">{reais(centavos)}</span>{" "}
      <span className="text-sm font-normal">
        {lucro ? "de lucro" : "no prejuízo"}
      </span>
    </span>
  );
}

function Numero({
  titulo,
  valor,
  detalhe,
  cor = "text-texto",
}: {
  titulo: string;
  valor: number;
  detalhe?: string;
  cor?: string;
}) {
  return (
    <div className="pn-fat-numero rounded-xl border border-borda bg-white/[0.02] px-3.5 py-3">
      <p className="text-xs text-suave">{titulo}</p>
      <p
        className={`mt-1 font-display text-lg font-semibold tabular-nums tracking-tight ${cor}`}
      >
        {reais(valor)}
      </p>
      {detalhe && (
        <p className="mt-0.5 truncate text-[11px] text-apagado">{detalhe}</p>
      )}
    </div>
  );
}

/** Linha com uma barra fina que mostra quanto ela pesa no total. */
function Linha({
  titulo,
  sub,
  valor,
  extra,
  parte,
  pendente = 0,
  cor,
}: {
  titulo: string;
  sub: string;
  valor: number;
  extra?: string;
  parte: number;
  pendente?: number;
  cor: string;
}) {
  return (
    <li className="pn-fat-linha group rounded-xl px-2.5 py-2.5">
      <div className="flex items-baseline gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-texto">{titulo}</p>
          <p className="truncate text-[11px] text-apagado">{sub}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm tabular-nums text-texto">
            {reais(valor)}
          </p>
          {extra && <p className="text-[11px] text-amber-300/90">{extra}</p>}
        </div>
      </div>
      <div
        className="mt-2 flex h-1 overflow-hidden rounded-full bg-white/[0.05]"
        aria-hidden
      >
        {/* Pago e o que falta, lado a lado, na escala do maior. */}
        <span
          className={`pn-barra pn-fat-barra h-full shrink-0 rounded-full ${cor}`}
          style={{ width: `${Math.min(100, Math.max(parte, 0.015) * 100)}%` }}
        />
        {pendente > 0 && (
          <span
            className="pn-barra pn-fat-barra h-full shrink-0 rounded-full bg-amber-300/40"
            style={{ width: `${Math.min(100, pendente * 100)}%` }}
          />
        )}
      </div>
    </li>
  );
}

const frequencia = (g: Gasto) =>
  g.frequencia === "unico"
    ? `Pago uma vez · ${dataCurta(g.inicio)}`
    : g.vezes === 0
      ? `${g.frequencia === "mensal" ? "Todo mês" : "Todo ano"} · começa em ${dataCurta(g.inicio)}`
      : `${g.frequencia === "mensal" ? "Todo mês" : "Todo ano"} desde ${dataCurta(g.inicio)} · ${g.vezes} ${g.vezes === 1 ? "vez" : "vezes"}${g.fim ? ` · parou em ${dataCurta(g.fim)}` : ""}`;

function situacao(r: Recebimento) {
  const quem = r.pagador ? `${r.pagador} · ` : "";
  if (r.pago_em) return `${quem}pago em ${dataCurta(r.pago_em)}`;
  if (r.recebido_centavos > 0) return `${quem}pagando em partes`;
  return `${quem}${r.vencimento ? `vence em ${dataCurta(r.vencimento)}` : "ainda não pagou"}`;
}

/**
 * O faturamento de um projeto: se deu lucro ou prejuízo, de onde veio o
 * dinheiro e para onde foi. Fica na página do projeto, em #faturamento.
 */
export function FaturamentoProjeto({ conta }: { conta: Conta }) {
  const { gastos, recebimentos, totais: t } = conta;
  const saiu = t.gasto_total + t.taxas;
  const vazio = !gastos.length && !recebimentos.length;
  const maiorEntrada = Math.max(
    1,
    ...recebimentos.map((r) => r.valor_centavos),
  );
  const saidas = [
    ...gastos.map((g) => ({
      chave: g.id,
      titulo: g.descricao,
      sub: frequencia(g),
      valor: g.total_centavos,
      mensal: g.mensal_centavos,
    })),
    ...(t.taxas > 0
      ? [
          {
            chave: "taxas",
            titulo: "Taxas das plataformas",
            sub: "Descontadas dos pagamentos que entraram",
            valor: t.taxas,
            mensal: 0,
          },
        ]
      : []),
  ].sort((a, b) => b.valor - a.valor);
  const pagos = recebimentos.filter((r) => r.pago_em).length;

  return (
    <Recolhivel id="faturamento" className="pn-fat" titulo="Faturamento" lado={!vazio && <Saldo centavos={t.saldo} />}>
        <p className="-mt-1 mb-4 text-xs text-suave">O que entrou menos os gastos e as taxas, até hoje.</p>

        {vazio ? (
          <p className="rounded-xl border border-dashed border-borda px-4 py-6 text-center text-sm text-suave">
            Nada anotado para este projeto ainda. Anote em{" "}
            <Link
              href="/painel/faturamento"
              className="text-texto underline decoration-white/20 underline-offset-2 hover:decoration-white/60"
            >
              Faturamento
            </Link>{" "}
            ou peça para o Claude.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 2xl:grid-cols-4">
              <Numero
                titulo="Entrou"
                valor={t.recebido}
                cor="text-emerald-300"
                detalhe={`${pagos} ${pagos === 1 ? "pagamento" : "pagamentos"}`}
              />
              <Numero
                titulo="Saiu"
                valor={saiu}
                cor="text-rose-300"
                detalhe={
                  t.taxas > 0
                    ? `${reais(t.taxas)} em taxas`
                    : "gastos do projeto"
                }
              />
              <Numero
                titulo="Falta receber"
                valor={t.a_receber}
                cor={t.a_receber ? "text-amber-200" : "text-texto"}
                detalhe={t.a_receber ? "ainda vai entrar" : "ninguém devendo"}
              />
              <Numero
                titulo="Custa por mês"
                valor={t.gasto_mensal}
                detalhe={
                  t.gasto_mensal ? "gastos que repetem" : "nada que repete"
                }
              />
            </div>

            <div className="mt-6 grid gap-6 2xl:grid-cols-2">
              <section aria-labelledby="fat-entrou">
                <h3
                  id="fat-entrou"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-suave"
                >
                  <ArrowDownLeft className="size-3.5 text-emerald-300" /> De
                  onde veio o dinheiro
                  <span className="ml-auto font-normal text-apagado">
                    {recebimentos.length} {recebimentos.length === 1 ? "ganho" : "ganhos"}
                  </span>
                </h3>
                {recebimentos.length ? (
                  <Rolagem quantos={recebimentos.length}>
                    {recebimentos.map((r) => (
                      <Linha
                        key={r.id}
                        titulo={r.descricao}
                        sub={situacao(r)}
                        valor={r.recebido_centavos}
                        extra={
                          r.falta_centavos
                            ? `falta ${reais(r.falta_centavos)}`
                            : undefined
                        }
                        parte={r.recebido_centavos / maiorEntrada}
                        pendente={r.falta_centavos / maiorEntrada}
                        cor="bg-emerald-400"
                      />
                    ))}
                  </Rolagem>
                ) : (
                  <p className="py-3 text-sm text-apagado">
                    Nenhum pagamento anotado.
                  </p>
                )}
              </section>

              <section aria-labelledby="fat-saiu">
                <h3
                  id="fat-saiu"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-suave"
                >
                  <ArrowUpRight className="size-3.5 text-rose-300" /> Para onde
                  foi
                  <span className="ml-auto font-normal text-apagado">
                    {gastos.length} {gastos.length === 1 ? "gasto" : "gastos"}
                    {t.taxas > 0 && " + taxas"}
                  </span>
                </h3>
                {saidas.length ? (
                  <Rolagem quantos={saidas.length}>
                    {saidas.map((s) => (
                      <Linha
                        key={s.chave}
                        titulo={s.titulo}
                        sub={s.sub}
                        valor={s.valor}
                        extra={
                          s.mensal ? `${reais(s.mensal)} por mês` : undefined
                        }
                        parte={saiu > 0 ? s.valor / saiu : 0}
                        cor="bg-rose-400"
                      />
                    ))}
                  </Rolagem>
                ) : (
                  <p className="py-3 text-sm text-apagado">
                    Nenhum gasto anotado.
                  </p>
                )}
              </section>
            </div>

            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-apagado">
              <span className="flex items-center gap-1.5">
                <Receipt className="size-3" /> A barra mostra quanto cada um
                pesa no total
              </span>
              {t.a_receber > 0 && (
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="size-3" /> Amarelo claro é o que
                  ainda falta entrar
                </span>
              )}
              {t.gasto_mensal > 0 && (
                <span className="flex items-center gap-1.5">
                  <Repeat className="size-3" /> Gastos que repetem contam cada
                  vez que já foram pagos
                </span>
              )}
              <Link
                href="/painel/faturamento"
                className="ml-auto text-suave hover:text-texto"
              >
                Editar no Faturamento
              </Link>
            </p>
          </>
        )}
    </Recolhivel>
  );
}
