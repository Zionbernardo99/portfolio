import Link from "next/link";
import { Building2 } from "lucide-react";
import { Abas } from "@/components/painel/abas";
import { LinhaGasto, LinhaRecebimento, NovoGasto, NovoRecebimento, reais } from "@/components/painel/dinheiro";
import { corDoNome, coresDoProjeto, LogoProjeto } from "@/components/painel/logo";
import { CaixaMarca, Secao } from "@/components/painel/secao";
import { COOKIE_RECOLHIDOS } from "@/components/painel/recolhidos";
import { cookies } from "next/headers";
import { Cartao, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos } from "@/painel/dados";
import { faturamento, mesAMes, proximosVencimentos, type LinhaProjeto } from "@/painel/dinheiro";
import { GraficoMeses } from "@/components/painel/grafico-meses";
import { ListaVencimentos } from "@/components/painel/vencimentos";

export const dynamic = "force-dynamic";

/** "R$ 120,00 de lucro", "R$ 80,00 no prejuízo" ou "Empatado". */
function Saldo({ centavos, curto = false }: { centavos: number; curto?: boolean }) {
  if (centavos === 0) return <span className="text-suave">Empatado</span>;
  const lucro = centavos > 0;
  return (
    <span className={lucro ? "text-emerald-300" : "text-rose-300"}>
      <span className="tabular-nums">{reais(centavos, curto)}</span>{" "}
      <span className="text-xs font-normal">{lucro ? "de lucro" : "no prejuízo"}</span>
    </span>
  );
}

/** Barra fina numa escala só para todas as linhas. */
function Barra({ valor, maximo, cor, rotulo }: { valor: number; maximo: number; cor: string; rotulo: string }) {
  const parte = maximo > 0 ? valor / maximo : 0;
  return (
    <div className="flex items-center gap-2" title={`${rotulo}: ${reais(valor)}`}>
      <span className="w-12 shrink-0 text-[11px] text-apagado">{rotulo}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
        {valor > 0 && (
          <div
            className={`pn-barra h-full w-full rounded-full ${cor}`}
            style={{ scale: `${Math.max(parte, 0.015)} 1` }}
          />
        )}
      </div>
      <span className="w-24 shrink-0 text-right font-mono text-xs tabular-nums text-suave">{reais(valor, true)}</span>
    </div>
  );
}

function LinhaDoProjeto({ l, maximo }: { l: LinhaProjeto; maximo: number }) {
  const cores = l.slug ? coresDoProjeto({ nome: l.nome, situacao: l.situacao ?? "", cores: l.cores }) : ["#a1a1aa", "#71717a"];
  const parado = l.situacao === "pausado";
  return (
    <CaixaMarca cores={cores.length ? cores : [corDoNome(l.nome)]} desligado={parado} className="relative p-4">
      <div className="flex flex-wrap items-center gap-3">
        {l.slug ? (
          <span className="pn-vivo-logo">
            <LogoProjeto logo={l.logo} nome={l.nome} tamanho={28} />
          </span>
        ) : (
          <span className="grid size-7 place-items-center rounded-lg bg-white/[0.06] text-xs font-semibold text-suave">G</span>
        )}
        <div className="min-w-0 flex-1">
          {l.slug ? (
            <Link
              href={`/painel/projetos/${l.slug}#faturamento`}
              title={`Ver o faturamento de ${l.nome}`}
              className="font-display font-semibold text-texto after:absolute after:inset-0 after:z-[1] after:rounded-2xl focus-visible:outline-none"
            >
              {l.nome}
            </Link>
          ) : (
            <span className="font-display font-semibold text-texto">Geral</span>
          )}
          <p className="text-[11px] text-apagado">
            {l.pagaram > 0 && `${l.pagaram} ${l.pagaram === 1 ? "pagamento recebido" : "pagamentos recebidos"}`}
            {l.pagaram > 0 && l.faltam > 0 && " · "}
            {l.faltam > 0 && <span className="text-amber-300/90">{l.faltam} para receber ({reais(l.a_receber)})</span>}
            {l.pagaram === 0 && l.faltam === 0 && (l.slug ? "Ainda sem pagamento anotado" : "Gastos que servem todos os projetos")}
          </p>
        </div>
        <div className="w-full pl-10 text-sm sm:w-auto sm:pl-0 sm:text-right">
          <Saldo centavos={l.recebido - l.gasto_total - l.taxas} />
          {l.gasto_mensal > 0 && <p className="text-[11px] text-apagado">custa {reais(l.gasto_mensal)} por mês</p>}
          {l.taxas > 0 && <p className="text-[11px] text-apagado">{reais(l.taxas)} de taxas</p>}
        </div>
      </div>
      <div className="mt-3 grid gap-1.5">
        <Barra valor={l.recebido} maximo={maximo} cor="bg-emerald-400" rotulo="Entrou" />
        <Barra valor={l.gasto_total + l.taxas} maximo={maximo} cor="bg-rose-400" rotulo="Saiu" />
      </div>
    </CaixaMarca>
  );
}

export default async function Faturamento({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const [{ totais, porProjeto, gastos, recebimentos }, projetos, biscoitos, meses, vencimentos] = await Promise.all([
    faturamento(),
    listarProjetos(),
    cookies(),
    mesAMes(12),
    proximosVencimentos(30),
  ]);
  const vaiEntrar = vencimentos.filter((v) => v.tipo === "receber").reduce((t, v) => t + v.valor_centavos, 0);
  const vaiSair = vencimentos.filter((v) => v.tipo === "pagar").reduce((t, v) => t + v.valor_centavos, 0);
  const recolhidos = new Set((biscoitos.get(COOKIE_RECOLHIDOS)?.value ?? "").split("."));
  // Projeto do trabalho roda na estrutura da empresa: não entra aqui.
  const opcoes = projetos.filter((p) => p.tipo !== "trabalho").map((p) => ({ slug: p.slug, nome: p.nome }));
  const faltam = recebimentos.filter((r) => !r.pago_em);
  const pagos = recebimentos.filter((r) => r.pago_em);
  const ativos = gastos.filter((g) => g.ativo || (g.frequencia !== "unico" && !g.fim));
  const outros = gastos.filter((g) => !ativos.includes(g));
  const maximo = Math.max(0, ...porProjeto.map((l) => Math.max(l.recebido, l.gasto_total + l.taxas)));
  const saiu = totais.gasto_total + totais.taxas;
  const saldo = totais.recebido - saiu;
  const vazio = !gastos.length && !recebimentos.length;

  return (
    <>
      <Titulo
        sub="Quanto já entrou, quanto falta entrar e quanto cada projeto custa."
        acao={
          <div className="flex flex-wrap gap-2">
            <NovoGasto projetos={opcoes} />
            <NovoRecebimento projetos={opcoes} />
          </div>
        }
      >
        Faturamento
      </Titulo>

      <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Cartao className="pn-dinheiro-destaque relative flex flex-col overflow-hidden">
          <p className="text-sm text-suave">Já entrou, somando todos os projetos</p>
          <p key={totais.recebido} className="pn-numero mt-2 font-display text-4xl font-semibold tracking-tight text-texto tabular-nums sm:text-5xl">
            {reais(totais.recebido)}
          </p>
          <p className="mt-1 text-sm text-apagado">
            {pagos.length ? `${pagos.length} ${pagos.length === 1 ? "pagamento recebido" : "pagamentos recebidos"}` : "Nenhum pagamento anotado ainda"}
            {totais.taxas > 0 && ` · ${reais(totais.taxas)} ficaram em taxas`}
          </p>
          <div className="mt-auto grid gap-1.5 pt-6">
            <Barra valor={totais.recebido} maximo={Math.max(totais.recebido, saiu)} cor="bg-emerald-400" rotulo="Entrou" />
            <Barra valor={saiu} maximo={Math.max(totais.recebido, saiu)} cor="bg-rose-400" rotulo="Saiu" />
          </div>
        </Cartao>

        <Cartao className="grid content-start divide-y divide-borda p-0!">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 p-5">
            <div>
              <p className="text-sm text-suave">Falta entrar</p>
              <p className="text-[11px] text-apagado">
                {faltam.length ? `${faltam.length} ${faltam.length === 1 ? "pagamento" : "pagamentos"}` : "Ninguém devendo"}
                {totais.atrasados > 0 && <span className="text-rose-300"> · {totais.atrasados} {totais.atrasados === 1 ? "atrasado" : "atrasados"}</span>}
              </p>
            </div>
            <p className="font-display text-2xl font-semibold tabular-nums tracking-tight text-amber-200">{reais(totais.a_receber)}</p>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 p-5">
            <div>
              <p className="text-sm text-suave">Custo por mês hoje</p>
              <p className="text-[11px] text-apagado">Gastos que repetem (os anuais divididos por 12)</p>
            </div>
            <p className="font-display text-2xl font-semibold tabular-nums tracking-tight text-texto">{reais(totais.gasto_mensal)}</p>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 p-5">
            <div>
              <p className="text-sm text-suave">Saldo até hoje</p>
              <p className="text-[11px] text-apagado">O que entrou menos gastos e taxas</p>
            </div>
            <p className="font-display text-2xl font-semibold tracking-tight">
              <Saldo centavos={saldo} />
            </p>
          </div>
        </Cartao>
      </section>

      {vazio ? (
        <div className="mt-8">
          <Vazio>
            Nada anotado ainda. Use os botões lá em cima ou fale para o Claude: “anota no faturamento que paguei 40 reais de domínio da Garage405”.
          </Vazio>
        </div>
      ) : (
        <>
          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Secao id="fat-meses" titulo="Mês a mês" fechado={recolhidos.has("fat-meses")}>
              <Cartao>
                <GraficoMeses meses={meses} />
              </Cartao>
            </Secao>
            <Secao
              id="fat-vencimentos"
              titulo="Próximos 30 dias"
              quantos={vencimentos.length}
              fechado={recolhidos.has("fat-vencimentos")}
              acao={
                vencimentos.length > 0 && (
                  <span className="hidden text-[11px] text-suave sm:inline">
                    {vaiEntrar > 0 && <span className="text-emerald-300">{reais(vaiEntrar)} entram</span>}
                    {vaiEntrar > 0 && vaiSair > 0 && " · "}
                    {vaiSair > 0 && <span>{reais(vaiSair)} saem</span>}
                  </span>
                )
              }
            >
              <Cartao className="p-3! sm:p-4!">
                {(vaiEntrar > 0 || vaiSair > 0) && (
                  <p className="mb-2 px-1 text-[11px] text-suave sm:hidden">
                    {vaiEntrar > 0 && <span className="text-emerald-300">{reais(vaiEntrar)} entram</span>}
                    {vaiEntrar > 0 && vaiSair > 0 && " · "}
                    {vaiSair > 0 && <span>{reais(vaiSair)} saem</span>}
                  </p>
                )}
                <div className="pn-rolar-venc max-h-[26rem] overflow-y-auto overscroll-contain">
                  <ListaVencimentos itens={vencimentos} />
                </div>
              </Cartao>
            </Secao>
          </div>

          <div className="mt-10">
            <Secao
              id="fat-projetos"
              titulo="Por projeto"
              quantos={porProjeto.length}
              fechado={recolhidos.has("fat-projetos")}
              acao={
                <span className="hidden items-center gap-3 text-[11px] text-suave sm:flex">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-emerald-400" aria-hidden /> Entrou
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-rose-400" aria-hidden /> Saiu até hoje (gastos e taxas)
                  </span>
                </span>
              }
            >
              <ul className="grid gap-3 lg:grid-cols-2">
                {porProjeto.map((l) => (
                  <LinhaDoProjeto key={l.chave} l={l} maximo={maximo} />
                ))}
              </ul>
            </Secao>
          </div>

          <section className="mt-10">
            <Subtitulo>Pagamentos</Subtitulo>
            <Abas
              base="/painel/faturamento"
              param="ver"
              inicial={ver === "pagos" ? "pagos" : ""}
              abas={[
                {
                  chave: "",
                  rotulo: (
                    <>
                      Falta receber <span className="text-suave/80">{faltam.length}</span>
                    </>
                  ),
                  conteudo: faltam.length ? (
                    <ul className="rounded-2xl border border-borda bg-superficie/80 p-2">
                      {faltam.map((r) => (
                        <LinhaRecebimento key={r.id} r={r} projetos={opcoes} />
                      ))}
                    </ul>
                  ) : (
                    <Vazio>Ninguém devendo.</Vazio>
                  ),
                },
                {
                  chave: "pagos",
                  rotulo: (
                    <>
                      Já pagaram <span className="text-suave/80">{pagos.length}</span>
                    </>
                  ),
                  conteudo: pagos.length ? (
                    <ul className="rounded-2xl border border-borda bg-superficie/80 p-2">
                      {pagos.map((r) => (
                        <LinhaRecebimento key={r.id} r={r} projetos={opcoes} />
                      ))}
                    </ul>
                  ) : (
                    <Vazio>Nenhum pagamento recebido ainda.</Vazio>
                  ),
                },
              ]}
            />
          </section>

          <section className="mt-10">
            <Subtitulo>Gastos</Subtitulo>
            {ativos.length ? (
              <ul className="rounded-2xl border border-borda bg-superficie/80 p-2">
                {ativos.map((g) => (
                  <LinhaGasto key={g.id} g={g} projetos={opcoes} />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhum gasto que se repete.</Vazio>
            )}
            {outros.length > 0 && (
              <details className="pn-sanfona mt-4">
                <summary className="inline-flex cursor-pointer items-center gap-1 text-sm text-suave hover:text-texto">
                  Pagos uma vez ou encerrados ({outros.length})
                </summary>
                <ul className="mt-3 rounded-2xl border border-borda bg-superficie/80 p-2">
                  {outros.map((g) => (
                    <LinhaGasto key={g.id} g={g} projetos={opcoes} />
                  ))}
                </ul>
              </details>
            )}
          </section>
        </>
      )}

      <p className="mt-10 flex items-center gap-1.5 text-[11px] text-apagado">
        <Building2 className="size-3" />
        Projetos do trabalho não entram aqui: o dinheiro deles é da empresa.
      </p>
    </>
  );
}
