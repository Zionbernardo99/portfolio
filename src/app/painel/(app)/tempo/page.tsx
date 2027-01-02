import Link from "next/link";
import { Bot, Clock, MessageSquare, MessagesSquare } from "lucide-react";
import { LogoProjeto } from "@/components/painel/logo";
import { AnotarHoras, Cronometro, duracao, ListaConversas, NumeroTempo } from "@/components/painel/tempo";
import { Cartao, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos } from "@/painel/dados";
import { cronometroRodando, listarConversas, tempoPorProjeto, totaisDoMes } from "@/painel/tempo";

export const dynamic = "force-dynamic";

/** Cores validadas no fundo do painel (azul e laranja, seguras para daltonismo). */
const COR_VOCE = "#338ced";
const COR_CLAUDE = "#e76624";

export default async function Tempo() {
  const [projetos, porProjeto, rodando, mes, semProjeto, recentes] = await Promise.all([
    listarProjetos(),
    tempoPorProjeto(),
    cronometroRodando(),
    totaisDoMes(),
    listarConversas({ semProjeto: true, limite: 30 }),
    listarConversas({ limite: 15 }),
  ]);
  const lista = projetos.map((p) => ({ slug: p.slug, nome: p.nome }));
  const maximo = Math.max(1, ...porProjeto.map((p) => p.meu + p.claude));
  const nomeMes = new Date().toLocaleDateString("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" });

  return (
    <>
      <Titulo sub="Quanto tempo você e o Claude passaram em cada projeto, e quantas mensagens você mandou." acao={<AnotarHoras projetos={lista} />}>
        Tempo
      </Titulo>

      <Cartao className="mb-6">
        <p className="mb-3 text-sm text-suave">Cronômetro</p>
        <Cronometro rodando={rodando} projetos={lista} />
      </Cartao>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <NumeroTempo icone={<Clock className="size-3.5" />} titulo="Suas horas" valor={duracao(mes.meu)} mes={`em ${nomeMes}`} />
        <NumeroTempo icone={<Bot className="size-3.5" />} titulo="Claude trabalhando" valor={duracao(mes.claude)} mes={`em ${nomeMes}`} />
        <NumeroTempo icone={<MessageSquare className="size-3.5" />} titulo="Mensagens para o Claude" valor={mes.mensagens.toLocaleString("pt-BR")} mes={`em ${nomeMes}`} />
        <NumeroTempo icone={<MessagesSquare className="size-3.5" />} titulo="Conversas" valor={mes.conversas.toLocaleString("pt-BR")} mes={`em ${nomeMes}`} />
      </section>

      <section className="mt-10">
        <Subtitulo
          acao={
            <span className="flex items-center gap-3 text-[11px] text-suave">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[3px]" style={{ background: COR_VOCE }} aria-hidden /> Você
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[3px]" style={{ background: COR_CLAUDE }} aria-hidden /> Claude
              </span>
            </span>
          }
        >
          Por projeto
        </Subtitulo>
        {porProjeto.length ? (
          <Cartao className="p-0!">
            <ul className="divide-y divide-borda">
              {porProjeto.map((p) => (
                <li key={p.slug} id={p.slug} className="grid scroll-mt-20 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-5 py-3.5 md:grid-cols-[auto_minmax(0,14rem)_minmax(0,1fr)_auto]">
                  <LogoProjeto logo={p.logo} nome={p.nome} tamanho={28} />
                  <Link href={`/painel/projetos/${p.slug}`} className="truncate text-sm font-medium text-texto hover:underline">
                    {p.nome}
                  </Link>
                  {/* Barra: tempo seu e do Claude, na mesma escala para todos. */}
                  <span
                    className="col-span-2 flex h-2 overflow-hidden rounded-full bg-white/[0.05] md:col-span-1"
                    role="img"
                    aria-label={`Você ${duracao(p.meu)}, Claude ${duracao(p.claude)}`}
                  >
                    {p.meu > 0 && <span className="pn-barra h-full" style={{ width: `${(p.meu / maximo) * 100}%`, background: COR_VOCE }} />}
                    {p.meu > 0 && p.claude > 0 && <span className="h-full w-[2px] bg-superficie" aria-hidden />}
                    {p.claude > 0 && <span className="pn-barra h-full" style={{ width: `${(p.claude / maximo) * 100}%`, background: COR_CLAUDE }} />}
                  </span>
                  <span className="col-span-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-suave md:col-span-1 md:justify-end">
                    <span>
                      Você <span className="tabular-nums text-texto">{duracao(p.meu)}</span>
                    </span>
                    <span>
                      Claude <span className="tabular-nums text-texto">{duracao(p.claude)}</span>
                    </span>
                    <span>
                      <span className="tabular-nums text-texto">{p.mensagens.toLocaleString("pt-BR")}</span> {p.mensagens === 1 ? "mensagem" : "mensagens"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Cartao>
        ) : (
          <Vazio>Nada contado ainda. Ligue o cronômetro ou converse com o Claude sobre um projeto.</Vazio>
        )}
      </section>

      {semProjeto.length > 0 && (
        <section className="mt-10">
          <Subtitulo>Conversas sem projeto</Subtitulo>
          <p className="-mt-2 mb-3 text-sm text-apagado">Não deu para saber o projeto pelo repositório. Escolha aqui e o tempo delas entra na conta dele.</p>
          <Cartao className="py-0!">
            <ListaConversas conversas={semProjeto} projetos={lista} />
          </Cartao>
        </section>
      )}

      <section className="mt-10">
        <Subtitulo>Conversas recentes</Subtitulo>
        {recentes.length ? (
          <Cartao className="py-0!">
            <ListaConversas conversas={recentes} projetos={lista} />
          </Cartao>
        ) : (
          <Vazio>Nenhuma conversa contada ainda. A contagem começa quando o contador estiver ligado (veja na página Claude).</Vazio>
        )}
      </section>
    </>
  );
}
