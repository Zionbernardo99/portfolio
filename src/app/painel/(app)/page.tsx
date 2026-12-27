import Link from "next/link";
import { AlertTriangle, CheckCircle2, FolderKanban, Lightbulb, ListTodo, Rocket } from "lucide-react";
import { CartaoProjeto } from "@/components/painel/projeto";
import { LinhaTarefa } from "@/components/painel/tarefa";
import { Cartao, LinkTexto, Subtitulo, Titulo, Vazio, quando } from "@/components/painel/ui";
import { Markdown } from "@/components/painel/markdown";
import { listarProjetos, listarResumos, listarTarefas, numerosGerais } from "@/painel/dados";

export const dynamic = "force-dynamic";

function Numero({ valor, texto, icone, tom = "" }: { valor: number; texto: string; icone: React.ReactNode; tom?: string }) {
  return (
    <Cartao className="flex items-center gap-4 p-4">
      <span className={`grid size-10 place-items-center rounded-xl bg-white/[0.05] ${tom}`}>{icone}</span>
      <span>
        <span className="block font-display text-2xl font-semibold leading-none">{valor}</span>
        <span className="mt-1 block text-xs text-suave">{texto}</span>
      </span>
    </Cartao>
  );
}

export default async function VisaoGeral() {
  const [n, projetos, abertas, feitas, resumos] = await Promise.all([
    numerosGerais(),
    listarProjetos(),
    listarTarefas({ abertas: true, limite: 8 }),
    listarTarefas({ situacao: "feita", limite: 6 }),
    listarResumos(1),
  ]);
  const ativos = projetos.filter((p) => p.situacao === "em_andamento" || p.situacao === "pausado" || p.situacao === "ideia");
  const noAr = projetos.filter((p) => p.situacao === "no_ar" || p.situacao === "entregue");
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <>
      <Titulo sub={hoje.charAt(0).toUpperCase() + hoje.slice(1)}>Olá, Zion</Titulo>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Numero valor={n.em_andamento} texto="em andamento" icone={<FolderKanban className="size-5" />} tom="text-violet-300" />
        <Numero valor={n.no_ar} texto="no ar" icone={<Rocket className="size-5" />} tom="text-emerald-300" />
        <Numero valor={n.abertas} texto="tarefas abertas" icone={<ListTodo className="size-5" />} tom="text-cyan-300" />
        <Numero valor={n.atrasadas} texto="atrasadas" icone={<AlertTriangle className="size-5" />} tom={n.atrasadas ? "text-rose-300" : "text-zinc-400"} />
        <Numero valor={n.feitas_semana} texto="feitas na semana" icone={<CheckCircle2 className="size-5" />} tom="text-emerald-300" />
        <Numero valor={n.ideias_novas} texto="ideias novas" icone={<Lightbulb className="size-5" />} tom="text-amber-300" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-8">
          <section>
            <Subtitulo acao={<LinkTexto href="/painel/projetos">Todos os projetos</LinkTexto>}>Em andamento</Subtitulo>
            {ativos.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ativos.map((p) => (
                  <CartaoProjeto key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <Vazio>Nenhum projeto em andamento.</Vazio>
            )}
          </section>
          <section>
            <Subtitulo>No ar</Subtitulo>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {noAr.map((p) => (
                <CartaoProjeto key={p.id} p={p} />
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <Cartao>
            <Subtitulo acao={<LinkTexto href="/painel/pendencias">Ver todas</LinkTexto>}>Próximas pendências</Subtitulo>
            {abertas.length ? (
              <ul className="-mx-2">
                {abertas.map((t) => (
                  <LinhaTarefa key={t.id} t={t} mostrarProjeto />
                ))}
              </ul>
            ) : (
              <Vazio>Nada pendente.</Vazio>
            )}
          </Cartao>
          <Cartao>
            <Subtitulo>Feitas por último</Subtitulo>
            {feitas.length ? (
              <ul className="-mx-2">
                {feitas.map((t) => (
                  <LinhaTarefa key={t.id} t={t} mostrarProjeto />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhuma tarefa concluída ainda.</Vazio>
            )}
          </Cartao>
          <Cartao>
            <Subtitulo acao={<LinkTexto href="/painel/resumos">Abrir</LinkTexto>}>Resumo da semana</Subtitulo>
            {resumos[0] ? (
              <div className="max-h-72 overflow-hidden text-sm [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
                <p className="mb-2 text-xs text-apagado">Semana de {resumos[0].semana.split("-").reverse().join("/")} · {quando(resumos[0].atualizado_em)}</p>
                <Markdown texto={resumos[0].texto} />
              </div>
            ) : (
              <Vazio>
                Ainda não tem resumo. Peça ao Claude: <span className="text-suave">&ldquo;faz o resumo semanal do painel&rdquo;</span>.
              </Vazio>
            )}
          </Cartao>
          <p className="text-center text-xs text-suave">
            <Link href="/" className="hover:text-texto">
              Abrir o portfólio público
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
