import Link from "next/link";
import { criarTarefa } from "@/app/painel/acoes";
import { LogoProjeto } from "@/components/painel/logo";
import { LinhaTarefa, NovaTarefa } from "@/components/painel/tarefa";
import { Cartao, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarTarefas, type Tarefa } from "@/painel/dados";

export const dynamic = "force-dynamic";

export default async function Pendencias({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const soAtrasadas = ver === "atrasadas";
  const [tarefas, projetos] = await Promise.all([
    listarTarefas(soAtrasadas ? { atrasadas: true, limite: 500 } : { abertas: true, limite: 500 }),
    listarProjetos(),
  ]);

  const grupos = new Map<string, { nome: string; slug: string | null; logo: string | null; itens: Tarefa[] }>();
  for (const t of tarefas) {
    const k = t.projeto_id ?? "geral";
    if (!grupos.has(k)) grupos.set(k, { nome: t.projeto_nome ?? "Geral", slug: t.projeto_slug, logo: t.projeto_logo, itens: [] });
    grupos.get(k)!.itens.push(t);
  }
  const ordem = [...grupos.values()].sort((a, b) => (a.slug === null ? -1 : b.slug === null ? 1 : b.itens.length - a.itens.length));

  return (
    <>
      <Titulo sub={`${tarefas.length} ${soAtrasadas ? "atrasadas" : "abertas"} em ${grupos.size} ${grupos.size === 1 ? "lugar" : "lugares"}`}>
        Pendências
      </Titulo>

      <div className="mb-6 flex gap-2">
        {[
          ["", "Todas abertas"],
          ["atrasadas", "Só atrasadas"],
        ].map(([v, t]) => (
          <Link
            key={v}
            href={v ? `/painel/pendencias?ver=${v}` : "/painel/pendencias"}
            className={`rounded-full px-3 py-1.5 text-sm ring-1 ring-inset ${(ver ?? "") === v ? "bg-white/[0.08] text-texto ring-white/15" : "text-suave ring-borda hover:text-texto"}`}
          >
            {t}
          </Link>
        ))}
      </div>

      <Cartao className="mb-6">
        <NovaTarefa projetos={projetos.map((p) => ({ slug: p.slug, nome: p.nome }))} acao={criarTarefa} />
      </Cartao>

      {ordem.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {ordem.map((g) => (
            <Cartao key={g.slug ?? "geral"}>
              <div className="mb-2 flex items-center gap-3">
                {g.slug ? <LogoProjeto logo={g.logo} nome={g.nome} tamanho={28} /> : null}
                {g.slug ? (
                  <Link href={`/painel/projetos/${g.slug}`} className="font-display font-semibold hover:text-white">
                    {g.nome}
                  </Link>
                ) : (
                  <span className="font-display font-semibold">Gerais (sem projeto)</span>
                )}
                <span className="ml-auto font-mono text-xs text-apagado">{g.itens.length}</span>
              </div>
              <ul className="-mx-2">
                {g.itens.map((t) => (
                  <LinhaTarefa key={t.id} t={t} />
                ))}
              </ul>
            </Cartao>
          ))}
        </div>
      ) : (
        <Vazio>{soAtrasadas ? "Nada atrasado." : "Nada pendente."}</Vazio>
      )}
    </>
  );
}
