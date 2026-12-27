import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye, Globe, Pencil, Trash2, Unlink } from "lucide-react";
import {
  criarTarefa,
  desvincular,
  excluirProjeto,
  salvarPortfolio,
  salvarProjeto,
  vincular,
} from "@/app/painel/acoes";
import { Confirmar, Enviar, FormAcao } from "@/components/painel/cliente";
import { LogoProjeto, LogoServico, nomeDoServico } from "@/components/painel/logo";
import { LinhaTarefa, NovaTarefa } from "@/components/painel/tarefa";
import {
  botao,
  botaoPequeno,
  botaoSecundario,
  Cartao,
  campo,
  Pilula,
  Progresso,
  quando,
  rotulo,
  SituacaoProjeto,
  Subtitulo,
  Vazio,
} from "@/components/painel/ui";
import { detalheProjeto, PROVEDORES, rotulos, SITUACOES, TIPOS } from "@/painel/dados";

export const dynamic = "force-dynamic";

export default async function PaginaProjeto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await detalheProjeto(decodeURIComponent(slug));
  if (!d) notFound();
  const { projeto: p, tarefas, vinculos, ideias } = d;
  const abertas = tarefas.filter((t) => t.situacao === "a_fazer" || t.situacao === "fazendo");
  const feitas = tarefas.filter((t) => t.situacao === "feita");
  const canceladas = tarefas.filter((t) => t.situacao === "cancelada");

  return (
    <>
      <Link href="/painel/projetos" className="mb-5 inline-flex items-center gap-1.5 text-sm text-suave hover:text-texto">
        <ArrowLeft className="size-4" /> Projetos
      </Link>

      <header className="mb-8 flex flex-wrap items-start gap-4">
        <LogoProjeto logo={p.logo} nome={p.nome} tamanho={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold sm:text-3xl">{p.nome}</h1>
            <SituacaoProjeto situacao={p.situacao} />
            {p.portfolio && (
              <Pilula className="bg-white/[0.05] text-suave ring-borda">
                <Eye className="size-3" /> No portfólio
              </Pilula>
            )}
          </div>
          <p className="mt-1 text-sm text-suave">
            {p.tipo === "cliente" && p.cliente ? `Cliente · ${p.cliente}` : rotulos.tipo[p.tipo]}
            {p.ano && ` · ${p.ano}`} · atualizado {quando(p.atualizado_em)} · criado por {rotulos.autor[p.criado_por]}
          </p>
          <div className="mt-3 max-w-md">
            <Progresso valor={p.progresso} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.site_url && (
            <a href={p.site_url} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
              <Globe className="size-4" /> Site
            </a>
          )}
          {p.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
              <ExternalLink className="size-4" /> {l.rotulo}
            </a>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {p.proximo_passo && (
            <Cartao className="border-violeta/30 bg-violeta/[0.06]">
              <p className="text-xs font-medium uppercase tracking-wider text-violet-300">Próximo passo</p>
              <p className="mt-1 text-texto">{p.proximo_passo}</p>
            </Cartao>
          )}

          <Cartao>
            <Subtitulo>
              Tarefas <span className="font-normal text-apagado">· {abertas.length} abertas, {feitas.length} feitas</span>
            </Subtitulo>
            <NovaTarefa projeto={p.slug} acao={criarTarefa} />
            <div className="mt-4">
              {abertas.length ? (
                <ul className="-mx-2">
                  {abertas.map((t) => (
                    <LinhaTarefa key={t.id} t={t} />
                  ))}
                </ul>
              ) : (
                <Vazio>Nenhuma tarefa aberta.</Vazio>
              )}
            </div>
            {feitas.length > 0 && (
              <details className="pn-sanfona mt-4" open={abertas.length === 0}>
                <summary className="cursor-pointer text-sm text-suave hover:text-texto">Feitas ({feitas.length})</summary>
                <ul className="-mx-2 mt-2">
                  {feitas.map((t) => (
                    <LinhaTarefa key={t.id} t={t} />
                  ))}
                </ul>
              </details>
            )}
            {canceladas.length > 0 && (
              <details className="pn-sanfona mt-2">
                <summary className="cursor-pointer text-sm text-suave hover:text-texto">Canceladas ({canceladas.length})</summary>
                <ul className="-mx-2 mt-2">
                  {canceladas.map((t) => (
                    <LinhaTarefa key={t.id} t={t} />
                  ))}
                </ul>
              </details>
            )}
          </Cartao>

          <Cartao>
            <Subtitulo>Sobre</Subtitulo>
            {p.resumo && <p className="text-texto">{p.resumo}</p>}
            {p.descricao && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-suave">{p.descricao}</p>}
            {p.funcionalidades.length > 0 && (
              <>
                <p className="mt-5 mb-2 text-xs font-medium uppercase tracking-wider text-apagado">Funcionalidades</p>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-suave marker:text-violeta">
                  {p.funcionalidades.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </>
            )}
            {p.tecnologias.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {p.tecnologias.map((t) => (
                  <span key={t} className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-xs text-suave">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {!p.resumo && !p.descricao && <Vazio>Sem descrição ainda.</Vazio>}
          </Cartao>

          {ideias.length > 0 && (
            <Cartao>
              <Subtitulo>Ideia de origem</Subtitulo>
              {ideias.map((i) => (
                <p key={i.id} className="text-sm text-suave">
                  #{i.numero} {i.titulo} · {quando(i.criado_em)}
                </p>
              ))}
            </Cartao>
          )}
        </div>

        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Onde está</Subtitulo>
            {vinculos.length ? (
              <ul className="space-y-2">
                {vinculos.map((v) => (
                  <li key={v.id} className="flex items-center gap-3">
                    <LogoServico provedor={v.provedor} tamanho={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-texto">{v.nome || v.recurso_id}</span>
                      <span className="block truncate text-xs text-apagado">
                        {nomeDoServico[v.provedor]}
                        {v.provedor === "github" && (
                          <>
                            {" · "}
                            <a
                              href={`https://github.com/${v.recurso_id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-texto"
                            >
                              {v.recurso_id}
                            </a>
                          </>
                        )}
                      </span>
                    </span>
                    <form action={desvincular}>
                      <input type="hidden" name="provedor" value={v.provedor} />
                      <input type="hidden" name="recurso" value={v.recurso_id} />
                      <Confirmar pergunta={`Desligar ${v.nome || v.recurso_id} deste projeto?`} className={botaoPequeno}>
                        <Unlink className="size-3" />
                        <span className="sr-only">Desligar</span>
                      </Confirmar>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio>Nada ligado. Use as telas de Repositórios e Hospedagem, ou ligue abaixo.</Vazio>
            )}
            <details className="pn-sanfona mt-4">
              <summary className="cursor-pointer text-xs text-suave hover:text-texto">Ligar à mão</summary>
              <form action={vincular} className="mt-2 grid gap-2">
                <input type="hidden" name="projeto" value={p.slug} />
                <select name="provedor" className={campo} aria-label="Serviço">
                  {PROVEDORES.map((s) => (
                    <option key={s} value={s}>
                      {nomeDoServico[s]}
                    </option>
                  ))}
                </select>
                <input name="recurso" required maxLength={200} placeholder='Id ("dono/repo" no GitHub)' className={campo} />
                <input name="nome" maxLength={200} placeholder="Nome para mostrar" className={campo} />
                <button type="submit" className={botaoSecundario}>
                  Ligar
                </button>
              </form>
            </details>
          </Cartao>

          <Cartao>
            <details className="pn-sanfona">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-display font-semibold">
                <Pencil className="size-4" /> Editar projeto
              </summary>
              <FormAcao acao={salvarProjeto} className="mt-4 grid gap-3">
                <input type="hidden" name="_projeto" value={p.slug} />
                <label>
                  <span className={rotulo}>Nome</span>
                  <input name="nome" defaultValue={p.nome} required maxLength={80} className={campo} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className={rotulo}>Situação</span>
                    <select name="situacao" defaultValue={p.situacao} className={campo}>
                      {SITUACOES.map((s) => (
                        <option key={s} value={s}>
                          {rotulos.situacao[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={rotulo}>Progresso (%)</span>
                    <input type="number" name="progresso" min={0} max={100} defaultValue={p.progresso} className={campo} />
                  </label>
                </div>
                <label>
                  <span className={rotulo}>Próximo passo</span>
                  <input name="proximo_passo" defaultValue={p.proximo_passo} maxLength={400} className={campo} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className={rotulo}>Tipo</span>
                    <select name="tipo" defaultValue={p.tipo} className={campo}>
                      {TIPOS.map((s) => (
                        <option key={s} value={s}>
                          {rotulos.tipo[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={rotulo}>Cliente</span>
                    <input name="cliente" defaultValue={p.cliente} maxLength={80} className={campo} />
                  </label>
                </div>
                <label>
                  <span className={rotulo}>Resumo</span>
                  <input name="resumo" defaultValue={p.resumo} maxLength={300} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Descrição</span>
                  <textarea name="descricao" defaultValue={p.descricao} maxLength={6000} rows={5} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Funcionalidades (uma por linha)</span>
                  <textarea name="funcionalidades" defaultValue={p.funcionalidades.join("\n")} rows={5} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Tecnologias (separadas por vírgula)</span>
                  <input name="tecnologias" defaultValue={p.tecnologias.join(", ")} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Site no ar</span>
                  <input name="site_url" defaultValue={p.site_url} maxLength={500} placeholder="https://…" className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Outros links (um por linha: Nome | https://…)</span>
                  <textarea
                    name="links"
                    defaultValue={p.links.map((l) => `${l.rotulo} | ${l.url}`).join("\n")}
                    rows={2}
                    className={campo}
                  />
                </label>
                <label>
                  <span className={rotulo}>Logo (caminho, https ou si:nome-do-ícone)</span>
                  <input name="logo" defaultValue={p.logo} maxLength={500} placeholder="/logos/projeto.webp" className={campo} />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2">
                    <span className={rotulo}>Endereço no painel</span>
                    <input name="slug" defaultValue={p.slug} maxLength={60} className={campo} />
                  </label>
                  <label>
                    <span className={rotulo}>Ano</span>
                    <input name="ano" defaultValue={p.ano} maxLength={20} className={campo} />
                  </label>
                </div>
                <label>
                  <span className={rotulo}>Categoria (filtro do portfólio)</span>
                  <input name="categoria" defaultValue={p.categoria} maxLength={40} className={campo} />
                </label>
                <Enviar className={botao}>Salvar</Enviar>
              </FormAcao>
            </details>
          </Cartao>

          <Cartao>
            <details className="pn-sanfona" open={p.portfolio}>
              <summary className="flex cursor-pointer list-none items-center gap-2 font-display font-semibold">
                <Eye className="size-4" /> Portfólio público
              </summary>
              <p className="mt-2 text-xs text-suave">
                Ligado, o projeto aparece em zionbernardo.vercel.app com o resumo, a descrição, as funcionalidades, as
                tecnologias e as fotos daqui. Muda na hora.
              </p>
              <FormAcao acao={salvarPortfolio} className="mt-4 grid gap-3">
                <input type="hidden" name="_projeto" value={p.slug} />
                <label className="flex items-center gap-3 text-sm">
                  <input type="checkbox" name="portfolio" defaultChecked={p.portfolio} className="size-4 accent-violet-500" />
                  Mostrar no portfólio
                </label>
                <label className="flex items-center gap-3 text-sm">
                  <input type="checkbox" name="destaque" defaultChecked={p.destaque} className="size-4 accent-violet-500" />
                  Card grande (destaque)
                </label>
                <label>
                  <span className={rotulo}>Ordem (menor aparece antes)</span>
                  <input type="number" name="portfolio_ordem" defaultValue={p.portfolio_ordem} min={0} max={10000} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Capa do card</span>
                  <input name="capa" defaultValue={p.capa} maxLength={500} placeholder="/projetos/nome/capa.webp" className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Fotos (uma por linha)</span>
                  <textarea name="imagens" defaultValue={p.imagens.join("\n")} rows={4} className={`${campo} font-mono text-xs`} />
                </label>
                <Enviar className={botao}>Salvar portfólio</Enviar>
              </FormAcao>
            </details>
          </Cartao>

          <form action={excluirProjeto} className="text-right">
            <input type="hidden" name="_projeto" value={p.slug} />
            <Confirmar
              pergunta={`Excluir o projeto ${p.nome} e todas as tarefas dele? Não dá para desfazer. (Para guardar, mude a situação para Arquivado.)`}
              className="inline-flex items-center gap-1.5 text-xs text-apagado hover:text-rose-300"
            >
              <Trash2 className="size-3" /> Excluir projeto
            </Confirmar>
          </form>
        </div>
      </div>
    </>
  );
}
