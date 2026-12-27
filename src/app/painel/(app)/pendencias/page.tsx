import Link from "next/link";
import { criarTarefa } from "@/app/painel/acoes";
import { LogoProjeto } from "@/components/painel/logo";
import { LinhaTarefa, NovaTarefa } from "@/components/painel/tarefa";
import { Abas } from "@/components/painel/abas";
import { Cartao, hojeIso, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarTarefas, type Tarefa } from "@/painel/dados";

export const dynamic = "force-dynamic";

function Grupos({ tarefas, vazio }: { tarefas: Tarefa[]; vazio: string }) {
  const grupos = new Map<string, { nome: string; slug: string | null; logo: string | null; itens: Tarefa[] }>();
  for (const t of tarefas) {
    const k = t.projeto_id ?? "geral";
    if (!grupos.has(k)) grupos.set(k, { nome: t.projeto_nome ?? "Geral", slug: t.projeto_slug, logo: t.projeto_logo, itens: [] });
    grupos.get(k)!.itens.push(t);
  }
  const ordem = [...grupos.values()].sort((a, b) => (a.slug === null ? -1 : b.slug === null ? 1 : b.itens.length - a.itens.length));
  if (!ordem.length) return <Vazio>{vazio}</Vazio>;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
  );
}

export default async function Pendencias({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const [abertas, projetos] = await Promise.all([listarTarefas({ abertas: true, limite: 500 }), listarProjetos()]);
  const hoje = hojeIso();
  const atrasadas = abertas.filter((t) => t.prazo !== null && t.prazo < hoje);

  return (
    <>
      <Titulo sub={`${abertas.length} abertas${atrasadas.length ? `, ${atrasadas.length} atrasadas` : ", nenhuma atrasada"}`}>Pendências</Titulo>

      <Cartao className="mb-6">
        <NovaTarefa projetos={projetos.map((p) => ({ slug: p.slug, nome: p.nome }))} acao={criarTarefa} />
      </Cartao>

      <Abas
        base="/painel/pendencias"
        param="ver"
        inicial={ver === "atrasadas" ? "atrasadas" : ""}
        abas={[
          { chave: "", rotulo: "Todas abertas", conteudo: <Grupos tarefas={abertas} vazio="Nada pendente." /> },
          {
            chave: "atrasadas",
            rotulo: (
              <>
                Só atrasadas <span className="text-suave/80">{atrasadas.length}</span>
              </>
            ),
            conteudo: <Grupos tarefas={atrasadas} vazio="Nada atrasado." />,
          },
        ]}
      />
    </>
  );
}
