import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye, Globe, Pencil, Trash2 } from "lucide-react";
import { criarTarefa, excluirProjeto, salvarPortfolio, salvarProjeto } from "@/app/painel/acoes";
import { Confirmar, Enviar, FormAcao } from "@/components/painel/cliente";
import { Chave, Cores, Escolha } from "@/components/painel/campos";
import { Recolhivel } from "@/components/painel/recolhivel";
import { FaturamentoProjeto } from "@/components/painel/faturamento-projeto";
import { FecharJanela, JanelaForm } from "@/components/painel/janela";
import { LogoProjeto } from "@/components/painel/logo";
import { OndeEsta } from "@/components/painel/onde-esta";
import { LinhaTarefa, NovaTarefa } from "@/components/painel/tarefa";
import {
  botao,
  botaoSecundario,
  Cartao,
  campo,
  Pilula,
  Progresso,
  quando,
  rotulo,
  SituacaoProjeto,
  Vazio,
} from "@/components/painel/ui";
import { detalheProjeto, rotulos, SITUACOES, TIPOS } from "@/painel/dados";
import { faturamentoDoProjeto } from "@/painel/dinheiro";
import { hospedagemDoSite } from "@/painel/hospedagem";
import { cronometroRodando, horasDoProjeto, listarConversas, tempoPorProjeto } from "@/painel/tempo";
import { AnotarHoras, Cronometro, duracao, ListaConversas, ListaHoras, NumeroTempo } from "@/components/painel/tempo";
import { Bot, Clock, MessageSquare } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PaginaProjeto({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ editar?: string }>;
}) {
  const { slug } = await params;
  const { editar: editarAberto } = await searchParams;
  const d = await detalheProjeto(decodeURIComponent(slug));
  if (!d) notFound();
  const { projeto: p, tarefas, vinculos, ideias } = d;
  // Projeto do trabalho não entra no faturamento: o dinheiro dele é da empresa.
  const [hospedagem, conta, tempos, rodando, horas, conversas] = await Promise.all([
    p.site_url ? hospedagemDoSite(p.site_url) : null,
    p.tipo === "trabalho" ? null : faturamentoDoProjeto(p.slug),
    tempoPorProjeto(),
    cronometroRodando(),
    horasDoProjeto(p.slug, 8),
    listarConversas({ projeto: p.slug, limite: 5 }),
  ]);
  const t = tempos.find((x) => x.slug === p.slug);
  const projetoTempo = { slug: p.slug, nome: p.nome };
  const abertas = tarefas.filter((t) => t.situacao === "a_fazer" || t.situacao === "fazendo");
  const feitas = tarefas.filter((t) => t.situacao === "feita");
  const canceladas = tarefas.filter((t) => t.situacao === "cancelada");

  const editar = (
    <JanelaForm
      grande
      abrirAoCarregar={editarAberto === "1"}
      titulo={`Editar ${p.nome}`}
      sub="Tudo o que aparece no painel sobre este projeto."
      icone={<Pencil className="size-5" />}
      classeBotao={botaoSecundario}
      botao={
        <>
          <Pencil className="size-4" /> Editar
        </>
      }
    >
      <FormAcao acao={salvarProjeto} className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <input type="hidden" name="_projeto" value={p.slug} />
        <label>
          <span className={rotulo}>Nome</span>
          <input name="nome" defaultValue={p.nome} required maxLength={80} className={campo} />
        </label>
        <label>
          <span className={rotulo}>Próximo passo</span>
          <input name="proximo_passo" defaultValue={p.proximo_passo} maxLength={400} className={campo} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Escolha
            name="situacao"
            rotulo="Situação"
            defaultValue={p.situacao}
            opcoes={SITUACOES.map((s) => ({ valor: s, rotulo: rotulos.situacao[s] }))}
          />
          <label>
            <span className={rotulo}>Progresso (%)</span>
            <input type="number" name="progresso" min={0} max={100} defaultValue={p.progresso} className={campo} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Escolha name="tipo" rotulo="Tipo" defaultValue={p.tipo} opcoes={TIPOS.map((s) => ({ valor: s, rotulo: rotulos.tipo[s] }))} />
          <label>
            <span className={rotulo}>Cliente</span>
            <input name="cliente" defaultValue={p.cliente} maxLength={80} className={campo} />
          </label>
        </div>
        <label className="sm:col-span-2">
          <span className={rotulo}>Resumo</span>
          <input name="resumo" defaultValue={p.resumo} maxLength={300} className={campo} />
        </label>
        <label>
          <span className={rotulo}>Descrição</span>
          <textarea name="descricao" defaultValue={p.descricao} maxLength={6000} rows={6} className={campo} />
        </label>
        <label>
          <span className={rotulo}>Funcionalidades (uma por linha)</span>
          <textarea name="funcionalidades" defaultValue={p.funcionalidades.join("\n")} rows={6} className={campo} />
        </label>
        <label>
          <span className={rotulo}>Site no ar</span>
          <input name="site_url" defaultValue={p.site_url} maxLength={500} placeholder="https://…" className={campo} />
        </label>
        <label>
          <span className={rotulo}>Tecnologias (separadas por vírgula)</span>
          <input name="tecnologias" defaultValue={p.tecnologias.join(", ")} className={campo} />
        </label>
        <label>
          <span className={rotulo}>Logo (caminho, https ou si:nome-do-ícone)</span>
          <input name="logo" defaultValue={p.logo} maxLength={500} placeholder="/logos/projeto.webp" className={campo} />
        </label>
        <label>
          <span className={rotulo}>Outros links (um por linha: Nome | https://…)</span>
          <textarea name="links" defaultValue={p.links.map((l) => `${l.rotulo} | ${l.url}`).join("\n")} rows={2} className={campo} />
        </label>
        <div className="sm:col-span-2">
          <Cores name="cores" defaultValue={p.cores} />
        </div>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <label>
            <span className={rotulo}>Endereço no painel</span>
            <input name="slug" defaultValue={p.slug} maxLength={60} className={campo} />
          </label>
          <label>
            <span className={rotulo}>Ano</span>
            <input name="ano" defaultValue={p.ano} maxLength={20} className={campo} />
          </label>
          <label>
            <span className={rotulo}>Categoria do portfólio</span>
            <input name="categoria" defaultValue={p.categoria} maxLength={40} className={campo} />
          </label>
        </div>
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao}>Salvar</Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );

  return (
    <>
      <Link href="/painel/projetos" className="mb-5 inline-flex items-center gap-1.5 text-sm text-suave hover:text-texto">
        <ArrowLeft className="size-4" /> Projetos
      </Link>

      <header data-desligado={p.situacao === "pausado" || undefined} className="pn-cabecalho-projeto mb-8 flex flex-wrap items-start gap-4">
        <span className={p.situacao === "pausado" ? "pn-sem-energia" : undefined} title={p.situacao === "pausado" ? "Projeto parado" : undefined}>
          <LogoProjeto logo={p.logo} nome={p.nome} tamanho={64} />
        </span>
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
          {editar}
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

          <Recolhivel
            titulo="Tarefas"
            extra={`· ${abertas.length} ${abertas.length === 1 ? "aberta" : "abertas"}, ${feitas.length} ${feitas.length === 1 ? "feita" : "feitas"}`}
            acao={<NovaTarefa projeto={p.slug} acao={criarTarefa} pequeno />}
          >
            <div>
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
          </Recolhivel>

          {conta && <FaturamentoProjeto conta={conta} />}

          <Recolhivel titulo="Sobre">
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
          </Recolhivel>

          {ideias.length > 0 && (
            <Recolhivel titulo="Ideia de origem">
              {ideias.map((i) => (
                <p key={i.id} className="text-sm text-suave">
                  #{i.numero} {i.titulo} · {quando(i.criado_em)}
                </p>
              ))}
            </Recolhivel>
          )}
        </div>

        <div className="space-y-6">
          <Recolhivel
            id="tempo"
            titulo="Tempo"
            extra={t && t.meu + t.claude > 0 ? `· ${duracao(t.meu + t.claude)}` : undefined}
            acao={<AnotarHoras projeto={projetoTempo} />}
          >
            <Cronometro rodando={rodando} projeto={projetoTempo} />
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <NumeroTempo icone={<Clock className="size-3.5" />} titulo="Suas horas" valor={duracao(t?.meu ?? 0)} mes={`${duracao(t?.meu_mes ?? 0)} este mês`} />
              <NumeroTempo icone={<Bot className="size-3.5" />} titulo="Claude" valor={duracao(t?.claude ?? 0)} mes={`${duracao(t?.claude_mes ?? 0)} este mês`} />
              <div className="col-span-2">
                <NumeroTempo
                  icone={<MessageSquare className="size-3.5" />}
                  titulo="Mensagens para o Claude"
                  valor={(t?.mensagens ?? 0).toLocaleString("pt-BR")}
                  mes={`${(t?.mensagens_mes ?? 0).toLocaleString("pt-BR")} este mês, em ${t?.conversas ?? 0} ${t?.conversas === 1 ? "conversa" : "conversas"}`}
                />
              </div>
            </div>
            {horas.length > 0 && (
              <details className="pn-sanfona mt-4">
                <summary className="cursor-pointer text-sm text-suave hover:text-texto">Suas últimas horas</summary>
                <div className="mt-2">
                  <ListaHoras horas={horas} />
                </div>
              </details>
            )}
            {conversas.length > 0 && (
              <details className="pn-sanfona mt-2">
                <summary className="cursor-pointer text-sm text-suave hover:text-texto">Últimas conversas com o Claude</summary>
                <ListaConversas conversas={conversas} projetos={[projetoTempo]} mostrarProjeto={false} />
              </details>
            )}
            <Link href="/painel/tempo" className="mt-3 inline-block text-xs text-suave hover:text-texto">
              Ver o tempo de todos os projetos
            </Link>
          </Recolhivel>

          <Recolhivel titulo="Onde está">
            <OndeEsta slug={p.slug} tipo={p.tipo} siteUrl={p.site_url} hospedagem={hospedagem} vinculos={vinculos} />
          </Recolhivel>


          <Recolhivel
            titulo="Portfólio público"
            aberta={false}
            lado={<span className={`text-xs ${p.portfolio ? "text-emerald-300" : "text-apagado"}`}>{p.portfolio ? "Aparece no site" : "Escondido"}</span>}
          >
              <p className="text-xs text-suave">
                Ligado, o projeto aparece em zionbernardo.tech com o resumo, a descrição, as funcionalidades, as
                tecnologias e as fotos daqui. Muda na hora.
              </p>
              <FormAcao acao={salvarPortfolio} className="mt-4 grid gap-3">
                <input type="hidden" name="_projeto" value={p.slug} />
                <Chave name="portfolio" defaultChecked={p.portfolio}>
                  Mostrar no portfólio
                </Chave>
                <Chave name="destaque" defaultChecked={p.destaque}>
                  Card grande (destaque)
                </Chave>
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
          </Recolhivel>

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
