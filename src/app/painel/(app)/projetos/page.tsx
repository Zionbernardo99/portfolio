import Link from "next/link";
import { Plus } from "lucide-react";
import { criarProjeto } from "@/app/painel/acoes";
import { Enviar, FormAcao } from "@/components/painel/cliente";
import { CartaoProjeto } from "@/components/painel/projeto";
import { botao, Cartao, campo, rotulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, rotulos, SITUACOES, TIPOS } from "@/painel/dados";

export const dynamic = "force-dynamic";

export default async function Projetos({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const { situacao } = await searchParams;
  const filtro = SITUACOES.includes(situacao as (typeof SITUACOES)[number]) ? situacao : undefined;
  const [todos, lista] = await Promise.all([
    listarProjetos({ incluirArquivados: true }),
    listarProjetos({ situacao: filtro }),
  ]);
  const contagem = (s: string) => todos.filter((p) => p.situacao === s).length;

  return (
    <>
      <Titulo sub={`${todos.length} projetos no painel`}>Projetos</Titulo>

      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/painel/projetos"
          className={`rounded-full px-3 py-1.5 text-sm ring-1 ring-inset ${!filtro ? "bg-white/[0.08] text-texto ring-white/15" : "text-suave ring-borda hover:text-texto"}`}
        >
          Ativos
        </Link>
        {SITUACOES.map((s) =>
          contagem(s) ? (
            <Link
              key={s}
              href={`/painel/projetos?situacao=${s}`}
              className={`rounded-full px-3 py-1.5 text-sm ring-1 ring-inset ${filtro === s ? "bg-white/[0.08] text-texto ring-white/15" : "text-suave ring-borda hover:text-texto"}`}
            >
              {rotulos.situacao[s]} <span className="text-apagado">{contagem(s)}</span>
            </Link>
          ) : null,
        )}
      </div>

      {lista.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((p) => (
            <CartaoProjeto key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <Vazio>Nenhum projeto aqui.</Vazio>
      )}

      <Cartao className="mt-10">
        <details>
          <summary className="flex cursor-pointer list-none items-center gap-2 font-display font-semibold">
            <Plus className="size-4" /> Novo projeto
          </summary>
          <FormAcao acao={criarProjeto} className="mt-4 grid gap-3 sm:grid-cols-2">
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
