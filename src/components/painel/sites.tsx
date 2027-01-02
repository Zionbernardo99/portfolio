import Link from "next/link";
import { LogoProjeto } from "@/components/painel/logo";
import { Cartao, Estado } from "@/components/painel/ui";
import { hostDe, situacaoSite, type HistoricoSite, type Site } from "@/painel/vps";

export type LinhaSite = {
  url: string;
  nome: string;
  logo?: string;
  /** Leva para a página do projeto. */
  slug?: string;
  /** O que o medidor viu na última conferência. Sem ela, ainda não conferiu. */
  site?: Site;
  /** Os últimos 30 dias. */
  historico?: HistoricoSite;
};

const fmtPct = (v: number) => `${v >= 99.995 ? "100" : v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 99 ? 2 : 1 })}%`;
const fmtDia = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDataCert = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });

const tomDoDia = (pct: number | null) => (pct === null ? "vazio" : pct >= 99.5 ? "ok" : pct >= 95 ? "alerta" : "erro");

/** Uma barrinha por dia: verde no ar o dia todo, amarela com quedas curtas, vermelha com quedas longas. */
function Dias({ h }: { h: HistoricoSite }) {
  const quedas = h.dias.filter((d) => d.pct !== null && d.pct < 99.5).length;
  return (
    <span
      className="pn-dias flex h-5 items-stretch gap-[2px]"
      role="img"
      aria-label={`Últimos 30 dias: ${quedas ? `${quedas} ${quedas === 1 ? "dia" : "dias"} com queda` : "sem queda"}`}
    >
      {h.dias.map((d) => {
        const [a, m, dd] = d.dia.split("-").map(Number);
        const quando = fmtDia.format(new Date(Date.UTC(a, m - 1, dd)));
        return (
          <span
            key={d.dia}
            data-tom={tomDoDia(d.pct)}
            className="pn-dia w-[5px] rounded-[2px] sm:w-1.5"
            title={d.pct === null ? `${quando}: sem conferência` : `${quando}: ${fmtPct(d.pct)} no ar`}
          />
        );
      })}
    </span>
  );
}

/** "certificado vence em 9 dias" quando está perto; senão só a data, discreta. */
function Certificado({ validade }: { validade: number }) {
  // eslint-disable-next-line react-hooks/purity -- página do servidor: a conta é feita na hora do pedido.
  const dias = Math.floor((validade * 1000 - Date.now()) / 86_400_000);
  if (dias < 0) return <span className="text-rose-300">certificado vencido</span>;
  if (dias <= 14) return <span className="text-rose-300">certificado vence em {dias} {dias === 1 ? "dia" : "dias"}</span>;
  if (dias <= 30) return <span className="text-amber-300">certificado vence em {dias} dias</span>;
  return <span>certificado até {fmtDataCert.format(new Date(validade * 1000))}</span>;
}

/** Lista de sites com a situação de cada um (o medidor da VPS confere a cada 5 minutos). */
export function ListaSites({ linhas }: { linhas: LinhaSite[] }) {
  return (
    <Cartao className="p-0!">
      <ul className="divide-y divide-borda">
        {linhas.map((l) => {
          const e = l.site ? situacaoSite(l.site) : { tom: "neutro" as const, texto: "Conferindo", motivo: "a primeira conferência leva até 10 minutos" };
          const h = l.historico;
          const validade = l.site?.validade;
          const ms = e.tom === "ok" && typeof l.site?.ms === "number" ? l.site.ms : null;
          return (
            <li
              key={l.url}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3 lg:grid-cols-[auto_minmax(0,1fr)_auto_7rem_7.5rem]"
            >
              <LogoProjeto logo={l.logo} nome={l.nome} tamanho={28} />
              <span className="min-w-0">
                {l.slug ? (
                  <Link href={`/painel/projetos/${l.slug}`} className="block truncate text-sm font-medium text-texto hover:underline">
                    {l.nome}
                  </Link>
                ) : (
                  <span className="block truncate text-sm font-medium text-texto">{l.nome}</span>
                )}
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-apagado hover:underline">
                  {hostDe(l.url)}
                </a>
                {e.motivo && (
                  <span className={`block text-xs ${e.tom === "erro" ? "text-rose-300" : e.tom === "alerta" ? "text-amber-300" : "text-apagado"}`}>
                    {e.motivo}
                  </span>
                )}
                {typeof validade === "number" && (
                  <span className="block text-[11px] text-apagado">
                    <Certificado validade={validade} />
                  </span>
                )}
              </span>
              <span className="lg:col-start-5 lg:row-start-1 lg:justify-self-end">
                <Estado tom={e.tom}>{e.texto}</Estado>
              </span>

              {/* Histórico: embaixo no celular, numa coluna no PC. */}
              {h && (
                <span className="col-span-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:justify-end">
                  <Dias h={h} />
                  <span className="text-xs text-suave lg:w-[5.5rem]">
                    {h.pct !== null ? (
                      <>
                        <span className="font-mono tabular-nums text-texto">{fmtPct(h.pct)}</span> no ar
                      </>
                    ) : (
                      "sem conferência"
                    )}
                  </span>
                </span>
              )}
              {ms !== null && (
                <span className="col-span-3 -mt-1 text-xs text-apagado lg:col-span-1 lg:col-start-4 lg:row-start-1 lg:mt-0 lg:text-right">
                  <span className="font-mono tabular-nums text-suave">{ms.toLocaleString("pt-BR")} ms</span>
                  <span className="lg:hidden"> agora</span>
                  {h?.ms ? (
                    <span className="lg:block">
                      <span className="lg:hidden"> · </span>média {h.ms.toLocaleString("pt-BR")} ms
                    </span>
                  ) : null}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {linhas.some((l) => l.historico) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-borda px-5 py-2.5 text-[11px] text-apagado">
          <span>Cada barrinha é um dia:</span>
          {(
            [
              ["ok", "no ar o dia todo"],
              ["alerta", "caiu um pouco"],
              ["erro", "caiu bastante"],
              ["vazio", "sem conferência"],
            ] as const
          ).map(([tom, texto]) => (
            <span key={tom} className="flex items-center gap-1.5">
              <span data-tom={tom} className="pn-dia h-2.5 w-1.5 rounded-[2px]" aria-hidden />
              {texto}
            </span>
          ))}
        </p>
      )}
    </Cartao>
  );
}
