import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Vencimento } from "@/painel/dinheiro";
import { reais } from "./dinheiro";
import { LogoProjeto } from "./logo";
import { hojeIso } from "./ui";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const emDias = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86_400_000;
};

function Quando({ v, hoje }: { v: Vencimento; hoje: string }) {
  const d = Math.round(emDias(v.dia) - emDias(hoje));
  if (v.atrasado) return <span className="text-rose-300">atrasado há {-d} {d === -1 ? "dia" : "dias"}</span>;
  if (d === 0) return <span className="text-amber-200">hoje</span>;
  if (d === 1) return <span className="text-amber-200">amanhã</span>;
  return <span className={d <= 7 ? "text-amber-200/90" : ""}>em {d} dias</span>;
}

/** O que vai entrar e o que vai sair nos próximos dias, por data. */
export function ListaVencimentos({ itens }: { itens: Vencimento[] }) {
  const hoje = hojeIso();
  if (!itens.length)
    return <p className="rounded-xl border border-dashed border-borda px-4 py-6 text-center text-sm text-suave">Nada vence nos próximos 30 dias.</p>;
  return (
    <ul className="-mx-2 grid gap-0.5">
      {itens.map((v) => {
        const [, m, d] = v.dia.split("-").map(Number);
        const receber = v.tipo === "receber";
        const href = v.projeto_slug ? `/painel/projetos/${v.projeto_slug}#faturamento` : "/painel/faturamento";
        return (
          <li key={`${v.tipo}-${v.numero}-${v.dia}`}>
            <Link href={href} className="pn-venc flex items-center gap-3 rounded-xl px-2 py-2.5">
              <span
                className={`grid w-11 shrink-0 place-items-center rounded-lg border py-1 text-center leading-none ${
                  v.atrasado ? "border-rose-400/30 bg-rose-400/[0.07]" : "border-borda bg-white/[0.03]"
                }`}
              >
                <span className="font-display text-base font-semibold tabular-nums text-texto">{d}</span>
                <span className="mt-0.5 text-[10px] text-apagado">{MESES[m - 1]}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 truncate text-sm text-texto">
                  {v.projeto_slug && v.projeto_nome && <LogoProjeto logo={v.projeto_logo} nome={v.projeto_nome} tamanho={16} />}
                  <span className="truncate">{v.descricao}</span>
                </span>
                <span className="block truncate text-[11px] text-apagado">
                  <Quando v={v} hoje={hoje} />
                  {" · "}
                  {receber ? (v.pagador ? `${v.pagador} paga` : "vai entrar") : v.frequencia === "anual" ? "renova todo ano" : "conta do mês"}
                  {v.parcela && ` · parcela ${v.parcela}`}
                  {!v.projeto_slug && " · Geral"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`flex items-center justify-end gap-1 font-mono text-sm tabular-nums ${receber ? "text-emerald-300" : "text-texto"}`}>
                  {receber ? <ArrowDownLeft className="size-3.5" aria-hidden /> : <ArrowUpRight className="size-3.5 text-rose-300" aria-hidden />}
                  {reais(v.valor_centavos)}
                </span>
                <span className="block text-[10px] text-apagado">{receber ? "entra" : "sai"}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
