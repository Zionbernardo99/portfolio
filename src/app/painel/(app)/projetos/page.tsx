import { FolderPlus, Plus } from "lucide-react";
import { criarProjeto } from "@/app/painel/acoes";
import { Enviar, FormAcao } from "@/components/painel/cliente";
import { Abas } from "@/components/painel/abas";
import { CartaoProjeto } from "@/components/painel/projeto";
import { Cores, Escolha } from "@/components/painel/campos";
import { FecharJanela, JanelaForm } from "@/components/painel/janela";
import { botao, botaoSecundario, campo, rotulo, Titulo, Vazio } from "@/components/painel/ui";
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

const novoProjeto = (
  <JanelaForm
    grande
    titulo="Novo projeto"
    sub="Depois de criar, você vai direto para a página dele."
    icone={<FolderPlus className="size-5" />}
    classeBotao={botao}
    botao={
      <>
        <Plus className="size-4" /> Novo projeto
      </>
    }
  >
    <FormAcao acao={criarProjeto} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
      <Escolha name="situacao" rotulo="Situação" defaultValue="em_andamento" opcoes={SITUACOES.map((s) => ({ valor: s, rotulo: rotulos.situacao[s] }))} />
      <Escolha name="tipo" rotulo="Tipo" defaultValue="pessoal" opcoes={TIPOS.map((s) => ({ valor: s, rotulo: rotulos.tipo[s] }))} />
      <label>
        <span className={rotulo}>Cliente (se for de cliente)</span>
        <input name="cliente" maxLength={80} className={campo} />
      </label>
      <label>
        <span className={rotulo}>Próximo passo</span>
        <input name="proximo_passo" maxLength={400} className={campo} />
      </label>
      <label>
        <span className={rotulo}>Site no ar (opcional)</span>
        <input name="site_url" maxLength={500} placeholder="https://…" className={campo} />
      </label>
      <label>
        <span className={rotulo}>Logo (opcional)</span>
        <input name="logo" maxLength={500} placeholder="/logos/projeto.webp ou si:nome-do-ícone" className={campo} />
      </label>
      <div className="sm:col-span-2">
        <Cores name="cores" />
      </div>
      <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
        <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
        <Enviar className={botao} pendente="Criando…">
          <Plus className="size-4" /> Criar projeto
        </Enviar>
      </div>
    </FormAcao>
  </JanelaForm>
);

export default async function Projetos({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const { situacao } = await searchParams;
  const filtro = SITUACOES.includes(situacao as (typeof SITUACOES)[number]) ? situacao : undefined;
  const todos = await listarProjetos({ incluirArquivados: true });
  const contagem = (s: string) => todos.filter((p) => p.situacao === s).length;

  return (
    <>
      <Titulo sub={`${todos.length} projetos no painel`} acao={novoProjeto}>
        Projetos
      </Titulo>

      <Abas
        base="/painel/projetos"
        param="situacao"
        inicial={filtro ?? ""}
        abas={[
          { chave: "", rotulo: "Ativos", conteudo: grade(todos.filter((p) => p.situacao !== "arquivado")) },
          // Em andamento, Parado e No ar aparecem sempre; as outras, quando têm projeto.
          ...SITUACOES.filter((s) => s === "em_andamento" || s === "pausado" || s === "no_ar" || contagem(s)).map((s) => ({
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

    </>
  );
}
