import { Check, Clock, MessageSquare, Play, Plus, Square, Timer, Trash2 } from "lucide-react";
import { anotarHoras, excluirHora, iniciarCronometro, ligarConversa, pararCronometro } from "@/app/painel/acoes";
import type { Conversa, Hora } from "@/painel/tempo";
import { BotaoAcao, Enviar, FormAcao } from "./cliente";
import { Calendario, Escolha, type Opcao } from "./campos";
import { FecharJanela, JanelaForm } from "./janela";
import { LogoProjeto } from "./logo";
import { Relogio } from "./relogio";
import { botao, botaoSecundario, campo, hojeIso, quando, rotulo } from "./ui";

export type ProjetoTempo = { slug: string; nome: string };

/** 2 h 15 min, 45 min, menos de 1 min. */
export function duracao(seg: number) {
  const min = Math.round(seg / 60);
  if (seg > 0 && min < 1) return "menos de 1 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const opcoes = (projetos: ProjetoTempo[]): Opcao[] => projetos.map((p) => ({ valor: p.slug, rotulo: p.nome }));

/** Começar e parar o cronômetro. Com "projeto", já é daquele projeto. */
export function Cronometro({ rodando, projetos, projeto }: { rodando: Hora | null; projetos?: ProjetoTempo[]; projeto?: ProjetoTempo }) {
  const deOutro = rodando && projeto && rodando.projeto_slug !== projeto.slug;
  if (rodando && !deOutro)
    return (
      <form action={pararCronometro} className="flex flex-wrap items-center gap-3">
        <span className="pn-gravando flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-3 py-2">
          <span className="pn-ponto-vivo size-2 rounded-full bg-emerald-400" aria-hidden />
          {!projeto && <LogoProjeto logo={rodando.projeto_logo} nome={rodando.projeto_nome} tamanho={20} />}
          <span className="text-sm text-suave">{projeto ? "Contando" : rodando.projeto_nome}</span>
          <Relogio inicio={String(rodando.inicio)} className="text-base text-texto" />
        </span>
        <BotaoAcao className={botaoSecundario}>
          <Square className="size-3.5 fill-current" /> Parar
        </BotaoAcao>
      </form>
    );
  return (
    <form action={iniciarCronometro} className="flex flex-wrap items-end gap-3">
      {projeto ? (
        <input type="hidden" name="projeto" value={projeto.slug} />
      ) : (
        <div className="w-full sm:w-72">
          <Escolha name="projeto" rotulo="Projeto" opcoes={opcoes(projetos ?? [])} placeholder="Escolha o projeto" />
        </div>
      )}
      <BotaoAcao className={botao}>
        <Play className="size-4 fill-current" /> Começar a contar
      </BotaoAcao>
      {deOutro && <p className="w-full text-xs text-apagado">O cronômetro de {rodando.projeto_nome} para sozinho quando este começar.</p>}
    </form>
  );
}

/** Anotar horas feitas sem o cronômetro. */
export function AnotarHoras({ projetos, projeto }: { projetos?: ProjetoTempo[]; projeto?: ProjetoTempo }) {
  return (
    <JanelaForm
      titulo="Anotar horas"
      sub="Tempo que você trabalhou sem ligar o cronômetro."
      icone={<Clock className="size-5" />}
      classeBotao={botaoSecundario}
      botao={
        <>
          <Plus className="size-4" /> Anotar horas
        </>
      }
    >
      <FormAcao acao={anotarHoras} limparAoSalvar className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {projeto ? (
          <input type="hidden" name="projeto" value={projeto.slug} />
        ) : (
          <div className="sm:col-span-2">
            <Escolha name="projeto" rotulo="Projeto" opcoes={opcoes(projetos ?? [])} placeholder="Escolha o projeto" />
          </div>
        )}
        <Calendario name="dia" rotulo="Dia" ariaLabel="Dia" defaultValue={hojeIso()} placeholder="Escolha o dia" />
        <label>
          <span className={rotulo}>Quanto tempo</span>
          <input name="duracao" required placeholder="1:30, 2h, 45min" maxLength={12} className={campo} inputMode="text" />
        </label>
        <label className="sm:col-span-2">
          <span className={rotulo}>O que fez (se quiser)</span>
          <input name="nota" maxLength={200} placeholder="Ex.: reunião com o cliente" className={campo} />
        </label>
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao} pendente="Anotando…">
            <Check className="size-4" /> Anotar
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}

/** Um número do tempo (com o do mês embaixo). */
export function NumeroTempo({ icone, titulo, valor, mes }: { icone: React.ReactNode; titulo: string; valor: string; mes?: string }) {
  return (
    <div className="pn-fat-numero rounded-xl border border-borda bg-white/[0.02] p-3.5">
      <p className="flex items-center gap-1.5 text-xs text-suave">
        {icone}
        {titulo}
      </p>
      <p className="mt-1 font-display text-xl font-semibold tabular-nums text-texto">{valor}</p>
      {mes && <p className="text-[11px] text-apagado">{mes}</p>}
    </div>
  );
}

export function ListaHoras({ horas }: { horas: Hora[] }) {
  return (
    <ul className="-mx-2 grid gap-0.5">
      {horas.map((h) => (
        <li key={h.id} className="pn-venc group flex items-center gap-3 rounded-xl px-2 py-2">
          <Timer className="size-4 shrink-0 text-apagado" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-texto">{h.nota || (h.fim ? "Cronômetro" : "Contando agora")}</span>
            <span className="text-[11px] text-apagado">{quando(h.inicio)}</span>
          </span>
          <span className="text-sm tabular-nums text-suave">{h.fim ? duracao(h.segundos) : <Relogio inicio={String(h.inicio)} />}</span>
          {h.fim && (
            <form action={excluirHora}>
              <input type="hidden" name="_hora" value={h.id} />
              <BotaoAcao className="pn-icone grid size-7 place-items-center rounded-lg text-apagado hover:bg-white/[0.06] hover:text-rose-300" title="Apagar">
                <Trash2 className="size-3.5" />
                <span className="sr-only">Apagar</span>
              </BotaoAcao>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

const linkConversa = (sessao: string) => (/^session_[A-Za-z0-9]+$/.test(sessao) ? `https://claude.ai/code/${sessao}` : null);

/** Conversas com o Claude: mensagens, tempo e de qual projeto é (dá para trocar). */
export function ListaConversas({ conversas, projetos, mostrarProjeto = true }: { conversas: Conversa[]; projetos: ProjetoTempo[]; mostrarProjeto?: boolean }) {
  const lista: Opcao[] = [{ valor: "", rotulo: "Sem projeto" }, ...opcoes(projetos)];
  return (
    <ul className="divide-y divide-borda">
      {conversas.map((c) => {
        const link = linkConversa(c.sessao);
        return (
          <li key={c.sessao} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="min-w-0 flex-1 basis-56">
              <span className="flex flex-wrap items-center gap-x-2 text-sm text-texto">
                <MessageSquare className="size-4 shrink-0 text-apagado" aria-hidden />
                <span className="whitespace-nowrap">
                  {c.mensagens} {c.mensagens === 1 ? "mensagem" : "mensagens"}
                </span>
                <span className="whitespace-nowrap text-suave">{duracao(c.segundos)} do Claude</span>
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-apagado">
                {quando(c.ultima)}
                {c.repos.length > 0 && ` · ${c.repos.slice(0, 3).join(", ")}${c.repos.length > 3 ? "…" : ""}`}
                {link && (
                  <>
                    {" · "}
                    <a href={link} target="_blank" rel="noopener noreferrer" className="hover:text-texto hover:underline">
                      abrir conversa
                    </a>
                  </>
                )}
              </span>
            </span>
            {mostrarProjeto && (
              <form action={ligarConversa} className="w-full sm:w-56">
                <input type="hidden" name="_sessao" value={c.sessao} />
                <Escolha name="projeto" ariaLabel="Projeto da conversa" opcoes={lista} defaultValue={c.projeto_slug ?? ""} pequeno autoEnviar />
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
