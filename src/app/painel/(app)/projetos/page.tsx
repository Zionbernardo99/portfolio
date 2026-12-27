import { Plus } from "lucide-react";
import { criarProjeto } from "@/app/painel/acoes";
import { Enviar, FormAcao } from "@/components/painel/cliente";
import { Abas } from "@/components/painel/abas";
import { CartaoProjeto } from "@/components/painel/projeto";
import { botao, Cartao, campo, rotulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, rotulos, SITUACOES, TIPOS, type ProjetoResumo } from "@/painel/dados";

export const dynamic = "force-dynamic";

function grade(lista: ProjetoResumo[]) {
  return lista.length ? (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {lista.map((p) => (
        <CartaoProjeto key={p.id} p={p} />
      ))}
    </div>
  ) : (
    <Vazio>Nenhum projeto aqui.</Vazio>
  );
}

export default async function Projetos({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const { situacao } = await searchParams;
  const filtro = SITUACOES.includes(situacao as (typeof SITUACOES)[number]) ? situacao : undefined;
  const todos = await listarProjetos({ incluirArquivados: true });
  const contagem = (s: string) => todos.filter((p) => p.situacao === s).length;

  return (
    <>
      <Titulo sub={`${todos.length} projetos no painel`}>Projetos</Titulo>

      <Abas
        base="/painel/projetos"
        param="situacao"
        inicial={filtro ?? ""}
        abas={[
          { chave: "", rotulo: "Ativos", conteudo: grade(todos.filter((p) => p.situacao !== "arquivado")) },
          ...SITUACOES.filter((s) => contagem(s)).map((s) => ({
            chave: s,
            rotulo: (
              <>
                {rotulos.situacao[s]} <span className="text-suave/80">{contagem(s)}</span>
              </>
            ),
            conteudo: grade(todos.filter((p) => p.situacao === s)),
          })),
        ]}
      />

      <Cartao className="mt-10">
        <details className="pn-sanfona">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-display font-semibold">
            <Plus className="size-4" /> Novo projeto
          </summary>
          <FormAcao acao={criarProjeto} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label>
              <span className={rotulo}>Nome</span>
              <input name="nome" required maxLength={80} className={campo} />
            </label>
            <label>
              <span className={rotulo}>Repositório no GitHub (opcional)</span>
              <input name="repo" placeholder="Zionbernardo99/nome" maxLength={200} className={campo} />
            </label>
            <label className="sm:col-span-2">
              <span className={rotulo}>Resumo</span>
              <input name="resumo" maxLength={300} className={campo} />
            </label>
            <label>
              <span className={rotulo}>Situação</span>
              <select name="situacao" defaultValue="em_andamento" className={campo}>
                {SITUACOES.map((s) => (
                  <option key={s} value={s}>
                    {rotulos.situacao[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={rotulo}>Tipo</span>
              <select name="tipo" defaultValue="pessoal" className={campo}>
                {TIPOS.map((s) => (
                  <option key={s} value={s}>
                    {rotulos.tipo[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={rotulo}>Cliente (se for de cliente)</span>
              <input name="cliente" maxLength={80} className={campo} />
            </label>
            <label>
              <span className={rotulo}>Próximo passo</span>
              <input name="proximo_passo" maxLength={400} className={campo} />
            </label>
            <div className="sm:col-span-2">
              <Enviar className={botao} pendente="Criando…">
                Criar projeto
              </Enviar>
            </div>
          </FormAcao>
        </details>
      </Cartao>
    </>
  );
}
