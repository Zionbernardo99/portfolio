import Link from "next/link";
import { Circle, CircleDot, ListPlus, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { editarTarefa, excluirTarefa, mudarTarefa } from "@/app/painel/acoes";
import { PRIORIDADES, rotulos, SITUACOES_TAREFA, type Tarefa } from "@/painel/dados";
import { BotaoAcao, BotaoConcluir, Confirmar, Enviar, FormAcao } from "./cliente";
import { Calendario, Escolha } from "./campos";
import { FecharJanela, JanelaForm } from "./janela";
import { LogoProjeto } from "./logo";
import { botao, botaoPequeno, botaoSecundario, campo, dataCurta, hojeIso, Prioridade, quando, rotulo } from "./ui";

function Autor({ quem }: { quem: "zion" | "claude" }) {
  return (
    <span className={quem === "claude" ? "text-orange-300/90" : "text-violet-300/90"}>{rotulos.autor[quem]}</span>
  );
}

const opcoesPrioridade = PRIORIDADES.map((p) => ({
  valor: p,
  rotulo: `Prioridade ${rotulos.prioridade[p].toLowerCase()}`,
  cor: p === "alta" ? "bg-rose-400" : p === "normal" ? "bg-cyan-400" : "bg-zinc-500",
}));
const corSituacaoTarefa: Record<Tarefa["situacao"], string> = {
  a_fazer: "bg-zinc-400",
  fazendo: "bg-cyan-400",
  feita: "bg-emerald-400",
  cancelada: "bg-zinc-600",
};

/** Mexida nos últimos 20 segundos. */
const recente = (d: Date | string) => Date.now() - new Date(d).getTime() < 20_000;

export function LinhaTarefa({ t, mostrarProjeto = false }: { t: Tarefa; mostrarProjeto?: boolean }) {
  const aberta = t.situacao === "a_fazer" || t.situacao === "fazendo";
  const atrasada = aberta && t.prazo !== null && t.prazo < hojeIso();
  // Criada ou mexida agora há pouco (por você ou pelo Claude): pisca uma vez.
  const nova = recente(t.feita_em ?? t.criado_em);
  return (
    <li
      id={`tarefa-${t.numero}`}
      className="pn-linha group relative scroll-mt-24 rounded-xl border border-transparent px-2 py-2.5 hover:border-borda hover:bg-white/[0.02]"
      data-nova={nova ? "" : undefined}
    >
      <div className="flex items-start gap-3">
        <form action={mudarTarefa}>
          <input type="hidden" name="_tarefa" value={t.id} />
          <input type="hidden" name="situacao" value={aberta ? "feita" : "a_fazer"} />
          <BotaoConcluir aberta={aberta} feita={t.situacao === "feita"} titulo={t.titulo} />
        </form>

        <div className="min-w-0 flex-1">
          <p className={`text-sm ${t.situacao === "feita" || t.situacao === "cancelada" ? "text-apagado line-through" : "text-texto"}`}>
            <span className="mr-1.5 font-mono text-xs text-apagado">#{t.numero}</span>
            {t.titulo}
          </p>
          {t.detalhe && <p className="mt-0.5 whitespace-pre-line text-xs text-suave">{t.detalhe}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-apagado">
            {mostrarProjeto && (
              <Link href={t.projeto_slug ? `/painel/projetos/${t.projeto_slug}` : "/painel/pendencias"} className="flex items-center gap-1.5 hover:text-texto">
                {t.projeto_nome ? <LogoProjeto logo={t.projeto_logo} nome={t.projeto_nome} tamanho={16} /> : null}
                {t.projeto_nome ?? "Geral"}
              </Link>
            )}
            {t.situacao === "fazendo" && (
              <span className="flex items-center gap-1 text-cyan-300">
                <CircleDot className="size-3" /> Fazendo
              </span>
            )}
            {t.situacao === "cancelada" && <span>Cancelada</span>}
            <Prioridade prioridade={t.prioridade} />
            {t.prazo && (
              <span className={atrasada ? "font-medium text-rose-300" : ""}>
                {atrasada ? "Atrasada · " : "Prazo "}
                {dataCurta(t.prazo)}
              </span>
            )}
            {t.situacao === "feita" && t.feita_por ? (
              <span>
                Feita por <Autor quem={t.feita_por} /> · {quando(t.feita_em)}
              </span>
            ) : (
              <span>
                Criada por <Autor quem={t.criada_por} /> · {quando(t.criado_em)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:absolute sm:top-2 sm:right-2 sm:hidden sm:rounded-lg sm:bg-superficie sm:p-0.5 sm:shadow-lg sm:group-hover:flex sm:group-focus-within:flex">
          {aberta && t.situacao !== "fazendo" && (
            <form action={mudarTarefa}>
              <input type="hidden" name="_tarefa" value={t.id} />
              <input type="hidden" name="situacao" value="fazendo" />
              <BotaoAcao className={botaoPequeno} title="Comecei">
                <Circle className="size-3" /> Fazendo
              </BotaoAcao>
            </form>
          )}
          {t.situacao === "cancelada" && (
            <form action={mudarTarefa}>
              <input type="hidden" name="_tarefa" value={t.id} />
              <input type="hidden" name="situacao" value="a_fazer" />
              <BotaoAcao className={botaoPequeno} title="Reabrir">
                <Undo2 className="size-3" />
              </BotaoAcao>
            </form>
          )}
          <form action={excluirTarefa}>
            <input type="hidden" name="_tarefa" value={t.id} />
            <Confirmar pergunta={`Excluir a tarefa #${t.numero}?`} className={botaoPequeno}>
              <Trash2 className="size-3" />
              <span className="sr-only">Excluir</span>
            </Confirmar>
          </form>
        </div>
      </div>

      <details className="pn-sanfona ml-8 mt-1">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] text-apagado hover:text-texto">
          <Pencil className="size-3" /> Editar
        </summary>
        <FormAcao acao={editarTarefa} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input type="hidden" name="_tarefa" value={t.id} />
          <label className="sm:col-span-2">
            <span className={rotulo}>Tarefa</span>
            <input name="titulo" defaultValue={t.titulo} maxLength={200} required className={campo} />
          </label>
          <label className="sm:col-span-2">
            <span className={rotulo}>Detalhe</span>
            <textarea name="detalhe" defaultValue={t.detalhe} maxLength={4000} rows={2} className={campo} />
          </label>
          <Escolha
            name="situacao"
            rotulo="Situação"
            defaultValue={t.situacao}
            opcoes={SITUACOES_TAREFA.map((s) => ({ valor: s, rotulo: rotulos.tarefa[s], cor: corSituacaoTarefa[s] }))}
          />
          <Escolha name="prioridade" rotulo="Prioridade" defaultValue={t.prioridade} opcoes={opcoesPrioridade} />
          <Calendario name="prazo" rotulo="Prazo" defaultValue={t.prazo} />
          <div className="flex items-end">
            <Enviar className={botao}>Salvar</Enviar>
          </div>
        </FormAcao>
      </details>
    </li>
  );
}

/** Botão "Nova tarefa" que abre a janela com o formulário. */
export function NovaTarefa({
  projeto,
  projetos,
  acao,
  pequeno = false,
}: {
  projeto?: string;
  projetos?: { slug: string; nome: string }[];
  acao: Parameters<typeof FormAcao>[0]["acao"];
  pequeno?: boolean;
}) {
  return (
    <JanelaForm
      titulo="Nova tarefa"
      icone={<ListPlus className="size-5" />}
      sub={projeto ? "Entra direto neste projeto." : "Escolha o projeto ou deixe em Geral."}
      classeBotao={pequeno ? botaoSecundario : botao}
      botao={
        <>
          <Plus className="size-4" /> Nova tarefa
        </>
      }
    >
      <FormAcao acao={acao} limparAoSalvar className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {projeto && <input type="hidden" name="_projeto" value={projeto} />}
        <label className="sm:col-span-2">
          <span className={rotulo}>O que precisa ser feito</span>
          <input name="titulo" placeholder="Ex.: trocar as fotos da página inicial" maxLength={200} required className={campo} />
        </label>
        <label className="sm:col-span-2">
          <span className={rotulo}>Detalhe (opcional)</span>
          <textarea name="detalhe" maxLength={4000} rows={3} className={campo} />
        </label>
        {projetos && (
          <div className="sm:col-span-2">
            <Escolha
              name="projeto"
              rotulo="Projeto"
              defaultValue=""
              opcoes={[{ valor: "", rotulo: "Geral (sem projeto)" }, ...projetos.map((p) => ({ valor: p.slug, rotulo: p.nome }))]}
            />
          </div>
        )}
        <Escolha name="prioridade" rotulo="Prioridade" defaultValue="normal" opcoes={opcoesPrioridade} />
        <Calendario name="prazo" rotulo="Prazo" />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao} pendente="Criando…">
            <Plus className="size-4" /> Criar tarefa
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}
