import { Lock, Plus } from "lucide-react";
import { atualizarServicos, projetoDoRepo } from "@/app/painel/acoes";
import { Enviar } from "@/components/painel/cliente";
import { LogoServico } from "@/components/painel/logo";
import { ProjetoDoRecurso, type ProjetoCurto } from "@/components/painel/recurso";
import { AvisoChave } from "@/components/painel/aviso-chave";
import { botaoPequeno, botaoSecundario, Cartao, Estado, quando, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarVinculos } from "@/painel/dados";
import { lerGithub, type Recurso } from "@/painel/servicos";

export const dynamic = "force-dynamic";

export default async function Repositorios() {
  const [g, vinculos, projetos] = await Promise.all([lerGithub(), listarVinculos(), listarProjetos({ incluirArquivados: true })]);
  const lista: ProjetoCurto[] = projetos.map((p) => ({ slug: p.slug, nome: p.nome, logo: p.logo }));
  const ligacao = (r: Recurso) => {
    const v = vinculos.find((x) => x.provedor === "github" && x.recurso_id.toLowerCase() === r.id.toLowerCase());
    return v ? { projeto: { slug: v.projeto_slug, nome: v.projeto_nome, logo: v.projeto_logo }, direto: true } : null;
  };
  const fora = g.itens.filter((r) => !ligacao(r));
  const dentro = g.itens.filter((r) => ligacao(r));
  const naoVistos = vinculos.filter((v) => v.provedor === "github" && !g.itens.some((r) => r.id.toLowerCase() === v.recurso_id.toLowerCase()));

  const Linha = ({ r }: { r: Recurso }) => (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-64">
        <p className="flex items-center gap-2">
          <a href={r.painelUrl} target="_blank" rel="noopener noreferrer" className="truncate font-medium text-texto hover:underline">
            {r.id}
          </a>
          {r.privado && <Lock className="size-3 shrink-0 text-apagado" aria-label="Privado" />}
          {r.estado && <Estado tom={r.tom}>{r.estado}</Estado>}
        </p>
        {r.detalhe && <p className="mt-0.5 truncate text-xs text-suave">{r.detalhe}</p>}
        <p className="mt-0.5 text-[11px] text-apagado">Último push {quando(r.atualizadoEm)}</p>
      </div>
      <div className="flex items-center gap-2">
        <ProjetoDoRecurso ligacao={ligacao(r)} provedor="github" recurso={r.id} nome={r.nome} projetos={lista} />
        {!ligacao(r) && (
          <form action={projetoDoRepo}>
            <input type="hidden" name="repo" value={r.id} />
            <input type="hidden" name="nome" value={r.nome} />
            <input type="hidden" name="descricao" value={(r.detalhe ?? "").split(" · ").slice(1).join(" · ")} />
            <input type="hidden" name="site" value={r.url ?? ""} />
            <Enviar className={botaoPequeno} pendente="Criando…">
              <Plus className="size-3" /> Criar projeto
            </Enviar>
          </form>
        )}
      </div>
    </li>
  );

  return (
    <>
      <Titulo
        sub={g.configurado && !g.erro ? `${g.itens.length} repositórios · ${dentro.length} no painel · ${fora.length} fora` : "Todos os seus repositórios do GitHub"}
        acao={
          <form action={atualizarServicos}>
            <Enviar className={botaoSecundario} pendente="Atualizando…">
              Atualizar
            </Enviar>
          </form>
        }
      >
        <span className="flex items-center gap-3">
          <LogoServico provedor="github" tamanho={36} /> Repositórios
        </span>
      </Titulo>

      {!g.configurado ? (
        <AvisoChave provedor="github" />
      ) : g.erro ? (
        <AvisoChave provedor="github" erro={g.erro} />
      ) : (
        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Ainda não estão no painel ({fora.length})</Subtitulo>
            {fora.length ? (
              <ul className="divide-y divide-borda">
                {fora.map((r) => (
                  <Linha key={r.id} r={r} />
                ))}
              </ul>
            ) : (
              <Vazio>Todos os repositórios já estão em algum projeto.</Vazio>
            )}
          </Cartao>
          <Cartao>
            <Subtitulo>Já estão no painel ({dentro.length})</Subtitulo>
            {dentro.length ? (
              <ul className="divide-y divide-borda">
                {dentro.map((r) => (
                  <Linha key={r.id} r={r} />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhum ainda.</Vazio>
            )}
          </Cartao>
        </div>
      )}

      {naoVistos.length > 0 && (
        <Cartao className="mt-6">
          <Subtitulo>Ligados, mas a chave não enxerga</Subtitulo>
          <p className="mb-3 text-xs text-suave">Repositórios de outras contas, ou que a chave do GitHub não tem permissão de ler.</p>
          <ul className="space-y-2 text-sm">
            {naoVistos.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-suave">{v.recurso_id}</span>
                <span className="text-texto">{v.projeto_nome}</span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}
