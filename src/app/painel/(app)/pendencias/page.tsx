import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { criarTarefa } from "@/app/painel/acoes";
import { corDoNome, coresDoProjeto, LogoProjeto } from "@/components/painel/logo";
import { GrupoMarca } from "@/components/painel/secao";
import { LinhaTarefa, NovaTarefa } from "@/components/painel/tarefa";
import { Abas } from "@/components/painel/abas";
import { hojeIso, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarTarefas, type Tarefa } from "@/painel/dados";

export const dynamic = "force-dynamic";

function Grupos({ tarefas, vazio, cores, parados }: { tarefas: Tarefa[]; vazio: string; cores: Map<string, string[]>; parados: Set<string> }) {
  const grupos = new Map<string, { nome: string; slug: string | null; logo: string | null; itens: Tarefa[] }>();
  for (const t of tarefas) {
    const k = t.projeto_id ?? "geral";
    if (!grupos.has(k)) grupos.set(k, { nome: t.projeto_nome ?? "Geral", slug: t.projeto_slug, logo: t.projeto_logo, itens: [] });
    grupos.get(k)!.itens.push(t);
  }
  const ordem = [...grupos.values()].sort((a, b) => (a.slug === null ? -1 : b.slug === null ? 1 : b.itens.length - a.itens.length));
  if (!ordem.length) return <Vazio>{vazio}</Vazio>;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      {ordem.map((g) => (
        <GrupoMarca key={g.slug ?? "geral"} desligado={!!g.slug && parados.has(g.slug)} cores={g.slug ? (cores.get(g.slug) ?? [corDoNome(g.nome)]) : ["#8b5cf6", "#22d3ee"]}>
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-5 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60">
            {g.slug ? (
              <span className="pn-vivo-logo">
                <LogoProjeto logo={g.logo} nome={g.nome} tamanho={28} />
              </span>
            ) : null}
            <span className="font-display font-semibold">{g.slug ? g.nome : "Gerais (sem projeto)"}</span>
            {g.slug && (
              <Link
                href={`/painel/projetos/${g.slug}`}
                className="pn-icone grid size-7 place-items-center rounded-lg text-apagado hover:bg-white/[0.07] hover:text-texto"
                aria-label={`Abrir ${g.nome}`}
              >
                <ArrowUpRight className="size-3.5" />
              </Link>
            )}
            <span key={g.itens.length} className="pn-numero ml-auto rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-suave">
              {g.itens.length}
            </span>
            <ChevronDown aria-hidden className="pn-seta-sanfona size-4 text-suave" />
          </summary>
          <ul className="-mt-2 px-3 pb-3">
            {g.itens.map((t) => (
              <LinhaTarefa key={t.id} t={t} />
            ))}
          </ul>
        </GrupoMarca>
      ))}
    </div>
  );
}

export default async function Pendencias({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const [abertas, feitas, projetos] = await Promise.all([
    listarTarefas({ abertas: true, limite: 500 }),
    listarTarefas({ situacao: "feita", limite: 200 }),
    listarProjetos({ incluirArquivados: true }),
  ]);
  const cores = new Map(projetos.map((p) => [p.slug, coresDoProjeto(p)]));
  const parados = new Set(projetos.filter((p) => p.situacao === "pausado").map((p) => p.slug));
  const ativos = projetos.filter((p) => p.situacao !== "arquivado");
  const hoje = hojeIso();
  const atrasadas = abertas.filter((t) => t.prazo !== null && t.prazo < hoje);

  return (
    <>
      <Titulo
        sub={`${abertas.length} abertas${atrasadas.length ? `, ${atrasadas.length} atrasadas` : ", nenhuma atrasada"}`}
        acao={<NovaTarefa projetos={ativos.map((p) => ({ slug: p.slug, nome: p.nome }))} acao={criarTarefa} />}
      >
        Pendências
      </Titulo>

      <Abas
        base="/painel/pendencias"
        param="ver"
        inicial={ver === "atrasadas" || ver === "concluidas" ? ver : ""}
        abas={[
          { chave: "", rotulo: "Todas abertas", conteudo: <Grupos tarefas={abertas} vazio="Nada pendente." cores={cores} parados={parados} /> },
          {
            chave: "atrasadas",
            rotulo: (
              <>
                Só atrasadas <span className="text-suave/80">{atrasadas.length}</span>
              </>
            ),
            conteudo: <Grupos tarefas={atrasadas} vazio="Nada atrasado." cores={cores} parados={parados} />,
          },
          {
            chave: "concluidas",
            rotulo: (
              <>
                Concluídas <span className="text-suave/80">{feitas.length}</span>
              </>
            ),
            conteudo: <Grupos tarefas={feitas} vazio="Nenhuma tarefa concluída ainda." cores={cores} parados={parados} />,
          },
        ]}
      />
    </>
  );
}
