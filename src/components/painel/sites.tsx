import Link from "next/link";
import { LogoProjeto } from "@/components/painel/logo";
import { Cartao, Estado } from "@/components/painel/ui";
import { hostDe, situacaoSite, type Site } from "@/painel/vps";

export type LinhaSite = {
  url: string;
  nome: string;
  logo?: string;
  /** Leva para a página do projeto. */
  slug?: string;
  /** O que o medidor viu na última conferência. Sem ela, ainda não conferiu. */
  site?: Site;
};

/** Lista de sites com a situação de cada um (o medidor da VPS confere a cada 5 minutos). */
export function ListaSites({ linhas }: { linhas: LinhaSite[] }) {
  return (
    <Cartao className="p-0!">
      <ul className="divide-y divide-borda">
        {linhas.map((l) => {
          const e = l.site ? situacaoSite(l.site) : { tom: "neutro" as const, texto: "Conferindo", motivo: "a primeira conferência leva até 10 minutos" };
          return (
            <li key={l.url} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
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
              </span>
              {e.tom === "ok" && typeof l.site?.ms === "number" && (
                <span className="hidden font-mono text-xs tabular-nums text-suave sm:inline">{l.site.ms.toLocaleString("pt-BR")} ms</span>
              )}
              <span className="col-start-2 sm:col-start-auto">
                <Estado tom={e.tom}>{e.texto}</Estado>
              </span>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}
