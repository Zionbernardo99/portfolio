import Link from "next/link";
import { AlertTriangle, ListTodo, PowerOff } from "lucide-react";
import { rotulos, SITUACOES, type ProjetoResumo } from "@/painel/dados";
import { CartaoVivo } from "./cartao-vivo";
import { corDoNome, LogoProjeto, LogoServico } from "./logo";
import { Progresso, SituacaoProjeto } from "./ui";

export function CartaoProjeto({ p }: { p: ProjetoResumo }) {
  const servicos = [...new Set(p.vinculos.map((v) => v.provedor))];
  const github =
    p.vinculos.find((v) => v.provedor === "github")?.recurso_id ?? null;
  return (
    <CartaoVivo
      slug={p.slug}
      nome={p.nome}
      situacao={p.situacao}
      situacoes={SITUACOES.map((s) => ({
        valor: s,
        rotulo: rotulos.situacao[s],
      }))}
      siteUrl={p.site_url}
      github={github}
      cores={p.cores?.length ? p.cores : [corDoNome(p.nome)]}
    >
      <Link
        href={`/painel/projetos/${p.slug}`}
        className="pn-cartao group flex h-full flex-col gap-4 rounded-2xl border border-borda bg-superficie/80 p-5"
      >
        <div className="flex items-start gap-3 pr-8">
          <span className="relative shrink-0">
            <span className="pn-vivo-logo">
              <LogoProjeto logo={p.logo} nome={p.nome} tamanho={44} />
            </span>
            <span aria-hidden className="pn-desligado" title="Parado">
              <PowerOff className="size-2.5" />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display font-semibold text-texto group-hover:text-white">
              {p.nome}
            </h3>
            <p className="truncate text-xs text-apagado">
              {p.tipo === "cliente" && p.cliente
                ? `Cliente · ${p.cliente}`
                : rotulos.tipo[p.tipo]}
            </p>
          </div>
          <SituacaoProjeto situacao={p.situacao} />
        </div>

        <Progresso valor={p.progresso} fino />

        <p className="line-clamp-2 min-h-10 text-sm text-suave">
          {p.proximo_passo ? (
            <>
              <span className="text-apagado">Próximo: </span>
              {p.proximo_passo}
            </>
          ) : (
            p.resumo || (
              <span className="text-apagado">Sem próximo passo definido.</span>
            )
          )}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 text-xs text-suave">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1" title="Tarefas abertas">
              <ListTodo className="size-3.5" /> {p.tarefas_abertas}
            </span>
            {p.tarefas_atrasadas > 0 && (
              <span
                className="flex items-center gap-1 text-rose-300"
                title="Atrasadas"
              >
                <AlertTriangle className="size-3.5" /> {p.tarefas_atrasadas}
              </span>
            )}
          </span>
          <span className="flex -space-x-1">
            {servicos.map((s) => (
              <LogoServico key={s} provedor={s} tamanho={22} />
            ))}
          </span>
        </div>
      </Link>
    </CartaoVivo>
  );
}
