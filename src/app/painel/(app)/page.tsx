import Link from "next/link";
import { cookies } from "next/headers";
import { AlertTriangle, CheckCircle2, FolderKanban, Lightbulb, ListTodo, Rocket } from "lucide-react";
import { CartaoProjeto } from "@/components/painel/projeto";
import { LinhaTarefa } from "@/components/painel/tarefa";
import { LinkTexto, Titulo, Vazio, quando } from "@/components/painel/ui";
import { Secao } from "@/components/painel/secao";
import { COOKIE_RECOLHIDOS } from "@/components/painel/recolhidos";
import { Markdown } from "@/components/painel/markdown";
import { Quadro } from "@/components/painel/quadros";
import { listarProjetos, listarResumos, listarTarefas, numerosGerais } from "@/painel/dados";

export const dynamic = "force-dynamic";

export default async function VisaoGeral() {
  const [n, projetos, abertas, feitas, resumos] = await Promise.all([
    numerosGerais(),
    listarProjetos(),
    listarTarefas({ abertas: true, limite: 8 }),
    listarTarefas({ situacao: "feita", limite: 6 }),
    listarResumos(1),
  ]);
  const recolhidos = new Set(((await cookies()).get(COOKIE_RECOLHIDOS)?.value ?? "").split("."));
  const ativos = projetos.filter((p) => p.situacao === "em_andamento" || p.situacao === "ideia");
  const parados = projetos.filter((p) => p.situacao === "pausado");
  const noAr = projetos.filter((p) => p.situacao === "no_ar" || p.situacao === "entregue");
  const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <>
      <Titulo sub={hoje.charAt(0).toUpperCase() + hoje.slice(1)}>Olá, Zion</Titulo>

      <div className="pn-quadros grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Quadro valor={n.em_andamento} texto="em andamento" href="/painel/projetos?situacao=em_andamento" icone={<FolderKanban className="size-5" />} tom="text-violet-300" cor="167 139 250" />
        <Quadro valor={n.no_ar} texto="no ar" href="/painel/projetos?situacao=no_ar" icone={<Rocket className="size-5" />} tom="text-emerald-300" cor="110 231 183" />
        <Quadro valor={n.abertas} texto="tarefas abertas" href="/painel/pendencias" icone={<ListTodo className="size-5" />} tom="text-cyan-300" cor="103 232 249" />
        <Quadro
          valor={n.atrasadas}
          texto="atrasadas"
          href="/painel/pendencias?ver=atrasadas"
          icone={<AlertTriangle className="size-5" />}
          tom={n.atrasadas ? "text-rose-300" : "text-zinc-400"}
          cor={n.atrasadas ? "253 164 175" : "161 161 170"}
          alerta={n.atrasadas > 0}
        />
        <Quadro valor={n.feitas_semana} texto="feitas na semana" href="/painel/resumos" icone={<CheckCircle2 className="size-5" />} tom="text-emerald-300" cor="110 231 183" />
        <Quadro valor={n.ideias_novas} texto="ideias novas" href="/painel/ideias" icone={<Lightbulb className="size-5" />} tom="text-amber-300" cor="252 211 77" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-8">
          <Secao id="andamento" titulo="Em andamento" quantos={ativos.length} fechado={recolhidos.has("andamento")} acao={<LinkTexto href="/painel/projetos">Todos os projetos</LinkTexto>}>
            {ativos.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ativos.map((p) => (
                  <CartaoProjeto key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <Vazio>Nenhum projeto em andamento.</Vazio>
            )}
          </Secao>
          <Secao id="parados" titulo="Parados" quantos={parados.length} fechado={recolhidos.has("parados")} acao={<LinkTexto href="/painel/projetos?situacao=pausado">Ver parados</LinkTexto>}>
            {parados.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {parados.map((p) => (
                  <CartaoProjeto key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <Vazio>Nenhum projeto parado. Para parar um, clique com o botão direito no cartão dele.</Vazio>
            )}
          </Secao>
          <Secao id="noar" titulo="No ar" quantos={noAr.length} fechado={recolhidos.has("noar")}>
            {noAr.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {noAr.map((p) => (
                  <CartaoProjeto key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <Vazio>Nenhum projeto no ar.</Vazio>
            )}
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao id="proximas" cartao titulo="Próximas pendências" quantos={abertas.length} fechado={recolhidos.has("proximas")} acao={<LinkTexto href="/painel/pendencias">Ver todas</LinkTexto>}>
            {abertas.length ? (
              <ul className="-mx-2">
                {abertas.map((t) => (
                  <LinhaTarefa key={t.id} t={t} mostrarProjeto />
                ))}
              </ul>
            ) : (
              <Vazio>Nada pendente.</Vazio>
            )}
          </Secao>
          <Secao id="feitas" cartao titulo="Feitas por último" quantos={feitas.length} fechado={recolhidos.has("feitas")}>
            {feitas.length ? (
              <ul className="-mx-2">
                {feitas.map((t) => (
                  <LinhaTarefa key={t.id} t={t} mostrarProjeto />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhuma tarefa concluída ainda.</Vazio>
            )}
          </Secao>
          <Secao id="resumo" cartao titulo="Resumo da semana" fechado={recolhidos.has("resumo")} acao={<LinkTexto href="/painel/resumos">Abrir</LinkTexto>}>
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
          </Secao>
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
