import Link from "next/link";
import { Check, Circle, CircleDot, Pencil, Trash2, Undo2 } from "lucide-react";
import { editarTarefa, excluirTarefa, mudarTarefa } from "@/app/painel/acoes";
import { PRIORIDADES, rotulos, SITUACOES_TAREFA, type Tarefa } from "@/painel/dados";
import { Confirmar, Enviar, FormAcao } from "./cliente";
import { LogoProjeto } from "./logo";
import { botao, botaoPequeno, campo, campoBase, dataCurta, hojeIso, Prioridade, quando, rotulo } from "./ui";

function Autor({ quem }: { quem: "zion" | "claude" }) {
  return (
    <span className={quem === "claude" ? "text-orange-300/90" : "text-violet-300/90"}>{rotulos.autor[quem]}</span>
  );
}

export function LinhaTarefa({ t, mostrarProjeto = false }: { t: Tarefa; mostrarProjeto?: boolean }) {
  const aberta = t.situacao === "a_fazer" || t.situacao === "fazendo";
  const atrasada = aberta && t.prazo !== null && t.prazo < hojeIso();
  return (
    <li className="group relative rounded-xl border border-transparent px-2 py-2.5 hover:border-borda hover:bg-white/[0.02]">
      <div className="flex items-start gap-3">
        <form action={mudarTarefa}>
          <input type="hidden" name="_tarefa" value={t.id} />
          <input type="hidden" name="situacao" value={aberta ? "feita" : "a_fazer"} />
          <button
            type="submit"
            className={`mt-0.5 grid size-5 place-items-center rounded-full border transition ${
              t.situacao === "feita"
                ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-300"
                : "border-zinc-500 text-transparent hover:border-emerald-400 hover:text-emerald-300"
            }`}
            title={aberta ? "Marcar como feita" : "Reabrir"}
            aria-label={aberta ? `Marcar "${t.titulo}" como feita` : `Reabrir "${t.titulo}"`}
          >
            <Check className="size-3" />
          </button>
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
              <button type="submit" className={botaoPequeno} title="Comecei">
                <Circle className="size-3" /> Fazendo
              </button>
            </form>
          )}
          {t.situacao === "cancelada" && (
            <form action={mudarTarefa}>
              <input type="hidden" name="_tarefa" value={t.id} />
              <input type="hidden" name="situacao" value="a_fazer" />
              <button type="submit" className={botaoPequeno} title="Reabrir">
                <Undo2 className="size-3" />
              </button>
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

      <details className="ml-8 mt-1">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] text-apagado hover:text-texto">
          <Pencil className="size-3" /> Editar
        </summary>
        <FormAcao acao={editarTarefa} className="mt-2 grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="_tarefa" value={t.id} />
          <label className="sm:col-span-2">
            <span className={rotulo}>Tarefa</span>
            <input name="titulo" defaultValue={t.titulo} maxLength={200} required className={campo} />
          </label>
          <label className="sm:col-span-2">
            <span className={rotulo}>Detalhe</span>
            <textarea name="detalhe" defaultValue={t.detalhe} maxLength={4000} rows={2} className={campo} />
          </label>
          <label>
            <span className={rotulo}>Situação</span>
            <select name="situacao" defaultValue={t.situacao} className={campo}>
              {SITUACOES_TAREFA.map((s) => (
                <option key={s} value={s}>
                  {rotulos.tarefa[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={rotulo}>Prioridade</span>
            <select name="prioridade" defaultValue={t.prioridade} className={campo}>
              {PRIORIDADES.map((s) => (
                <option key={s} value={s}>
                  {rotulos.prioridade[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={rotulo}>Prazo</span>
            <input type="date" name="prazo" defaultValue={t.prazo ?? ""} className={campo} />
          </label>
          <div className="flex items-end">
            <Enviar className={botao}>Salvar</Enviar>
          </div>
        </FormAcao>
      </details>
    </li>
  );
}

export function NovaTarefa({
  projeto,
  projetos,
  acao,
}: {
  projeto?: string;
  projetos?: { slug: string; nome: string }[];
  acao: Parameters<typeof FormAcao>[0]["acao"];
}) {
  return (
    <FormAcao acao={acao} limparAoSalvar className="flex flex-col gap-2">
      {projeto && <input type="hidden" name="_projeto" value={projeto} />}
      <input name="titulo" placeholder="Nova tarefa…" maxLength={200} required className={campo} aria-label="Nova tarefa" />
      <div className="flex flex-wrap gap-2">
        {projetos && (
          <select name="projeto" className={`${campoBase} min-w-0 flex-1`} aria-label="Projeto" defaultValue="">
            <option value="">Geral (sem projeto)</option>
            {projetos.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.nome}
              </option>
            ))}
          </select>
        )}
        <select name="prioridade" defaultValue="normal" className={campoBase} aria-label="Prioridade">
          {PRIORIDADES.map((s) => (
            <option key={s} value={s}>
              Prioridade {rotulos.prioridade[s].toLowerCase()}
            </option>
          ))}
        </select>
        <input type="date" name="prazo" className={campoBase} aria-label="Prazo" title="Prazo (opcional)" />
        <Enviar className={botao} pendente="Criando…">
          Adicionar
        </Enviar>
      </div>
    </FormAcao>
  );
}
