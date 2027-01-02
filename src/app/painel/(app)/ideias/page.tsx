import Link from "next/link";
import { Lightbulb, Plus, Rocket, Trash2 } from "lucide-react";
import { criarIdeia, excluirIdeia, ideiaParaProjeto, mudarIdeia } from "@/app/painel/acoes";
import { Confirmar, Enviar, FormAcao } from "@/components/painel/cliente";
import { Escolha } from "@/components/painel/campos";
import { FecharJanela, JanelaForm } from "@/components/painel/janela";
import { botao, botaoPequeno, botaoSecundario, campo, quando, rotulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarIdeias, rotulos, SITUACOES_IDEIA } from "@/painel/dados";

export const dynamic = "force-dynamic";

const corIdeia: Record<(typeof SITUACOES_IDEIA)[number], string> = {
  nova: "bg-amber-300",
  pensando: "bg-violet-400",
  virou_projeto: "bg-emerald-400",
  descartada: "bg-zinc-600",
};

export default async function Ideias() {
  const ideias = await listarIdeias();
  const abertas = ideias.filter((i) => i.situacao === "nova" || i.situacao === "pensando");
  const outras = ideias.filter((i) => !abertas.includes(i));

  const Item = ({ i }: { i: (typeof ideias)[number] }) => (
    <li id={`ideia-${i.numero}`} className="pn-linha flex scroll-mt-24 flex-wrap items-start gap-3 rounded-xl border border-borda bg-white/[0.02] p-4">
      <div className="min-w-0 flex-1">
        <p className="text-texto">
          <span className="mr-1.5 font-mono text-xs text-apagado">#{i.numero}</span>
          {i.titulo}
        </p>
        {i.detalhe && <p className="mt-1 whitespace-pre-line text-sm text-suave">{i.detalhe}</p>}
        <p className="mt-2 text-[11px] text-apagado">
          Anotada por <span className={i.criada_por === "claude" ? "text-orange-300/90" : "text-violet-300/90"}>{rotulos.autor[i.criada_por]}</span> ·{" "}
          {quando(i.criado_em)}
          {i.projeto_slug && (
            <>
              {" · virou "}
              <Link href={`/painel/projetos/${i.projeto_slug}`} className="text-violet-300 hover:underline">
                {i.projeto_nome}
              </Link>
            </>
          )}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <form action={mudarIdeia}>
          <input type="hidden" name="_ideia" value={i.id} />
          <Escolha
            name="situacao"
            pequeno
            autoEnviar
            ariaLabel="Situação da ideia"
            defaultValue={i.situacao}
            opcoes={SITUACOES_IDEIA.map((s) => ({ valor: s, rotulo: rotulos.ideia[s], cor: corIdeia[s] }))}
          />
        </form>
        {!i.projeto_id && (
          <form action={ideiaParaProjeto}>
            <input type="hidden" name="_ideia" value={i.id} />
            <Confirmar pergunta={`Criar um projeto a partir da ideia #${i.numero}?`} className={botaoPequeno}>
              <Rocket className="size-3" /> Virar projeto
            </Confirmar>
          </form>
        )}
        <form action={excluirIdeia}>
          <input type="hidden" name="_ideia" value={i.id} />
          <Confirmar pergunta={`Excluir a ideia #${i.numero}?`} className={botaoPequeno}>
            <Trash2 className="size-3" />
            <span className="sr-only">Excluir</span>
          </Confirmar>
        </form>
      </div>
    </li>
  );

  return (
    <>
      <Titulo
        sub="Anote aqui ou fale para o Claude: “anota essa ideia no painel”."
        acao={
          <JanelaForm
            titulo="Nova ideia"
            sub="Fica na caixa até você decidir se vira projeto."
            icone={<Lightbulb className="size-5" />}
            classeBotao={botao}
            botao={
              <>
                <Plus className="size-4" /> Nova ideia
              </>
            }
          >
            <FormAcao acao={criarIdeia} limparAoSalvar className="grid gap-3">
              <label>
                <span className={rotulo}>Qual é a ideia?</span>
                <input name="titulo" placeholder="Ex.: app para marcar horário na barbearia" required maxLength={200} className={campo} />
              </label>
              <label>
                <span className={rotulo}>Detalhes (opcional)</span>
                <textarea name="detalhe" maxLength={4000} rows={5} className={campo} />
              </label>
              <div className="mt-2 flex justify-end gap-2">
                <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
                <Enviar className={botao} pendente="Anotando…">
                  <Lightbulb className="size-4" /> Anotar ideia
                </Enviar>
              </div>
            </FormAcao>
          </JanelaForm>
        }
      >
        Caixa de ideias
      </Titulo>

      {abertas.length ? (
        <ul className="space-y-3">
          {abertas.map((i) => (
            <Item key={i.id} i={i} />
          ))}
        </ul>
      ) : (
        <Vazio>A caixa está vazia.</Vazio>
      )}

      {outras.length > 0 && (
        <details className="pn-sanfona mt-8">
          <summary className="cursor-pointer text-sm text-suave hover:text-texto">Viraram projeto ou descartadas ({outras.length})</summary>
          <ul className="mt-3 space-y-3">
            {outras.map((i) => (
              <Item key={i.id} i={i} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
