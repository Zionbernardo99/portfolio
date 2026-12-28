import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Check, CircleDollarSign, HandCoins, Pencil, Power, Receipt, Trash2, Undo2, X } from "lucide-react";
import {
  criarGasto,
  criarRecebimento,
  editarGasto,
  editarRecebimento,
  encerrarGasto,
  excluirGasto,
  excluirParte,
  excluirRecebimento,
  marcarRecebido,
  receberParte,
} from "@/app/painel/acoes";
import { FREQUENCIAS, type Gasto, type Recebimento } from "@/painel/dinheiro";
import { BotaoAcao, Confirmar, Enviar, FormAcao } from "./cliente";
import { Calendario, Escolha, type Opcao } from "./campos";
import { FecharJanela, JanelaForm } from "./janela";
import { LogoProjeto } from "./logo";
import { botao, botaoPequeno, botaoSecundario, campo, dataCurta, hojeIso, quando, rotulo } from "./ui";

const fmtReais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmtCurto = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** Sempre sem sinal: quem diz se é lucro ou prejuízo é o texto ao lado. */
export const reais = (centavos: number, curto = false) =>
  (curto && Math.abs(centavos) >= 100_000 ? fmtCurto : fmtReais).format(Math.abs(centavos) / 100);

const valorNoCampo = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const mesAno = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
};

export type ProjetoOpcao = { slug: string; nome: string };
const opcoesProjeto = (projetos: ProjetoOpcao[]): Opcao[] => [
  { valor: "", rotulo: "Geral (todos os projetos)" },
  ...projetos.map((p) => ({ valor: p.slug, rotulo: p.nome })),
];
const opcoesFrequencia: Opcao[] = FREQUENCIAS.map((f) => ({
  valor: f,
  rotulo: f === "unico" ? "Pago uma vez só" : f === "mensal" ? "Todo mês" : "Todo ano",
  cor: f === "unico" ? "bg-zinc-400" : f === "mensal" ? "bg-cyan-400" : "bg-violet-400",
}));

function CampoValor({ defaultValue, titulo = "Valor" }: { defaultValue?: number; titulo?: string }) {
  return (
    <label>
      <span className={rotulo}>{titulo}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-apagado">R$</span>
        <input
          name="valor"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          required
          maxLength={16}
          pattern="[0-9., ]+"
          title="Só números, por exemplo 49,90"
          defaultValue={defaultValue ? valorNoCampo(defaultValue) : undefined}
          className={`${campo} pl-9 font-mono`}
        />
      </span>
    </label>
  );
}

function CamposGasto({ g, projetos }: { g?: Gasto; projetos: ProjetoOpcao[] }) {
  return (
    <>
      <label className="sm:col-span-2">
        <span className={rotulo}>O que é</span>
        <input
          name="descricao"
          defaultValue={g?.descricao}
          placeholder="Ex.: domínio .com.br, VPS, plano do Supabase"
          maxLength={200}
          required
          className={campo}
        />
      </label>
      <CampoValor defaultValue={g?.valor_centavos} />
      <Escolha name="frequencia" rotulo="De quanto em quanto tempo" defaultValue={g?.frequencia ?? "mensal"} opcoes={opcoesFrequencia} />
      <div className="sm:col-span-2">
        <Escolha name="projeto" rotulo="Projeto" defaultValue={g?.projeto_slug ?? ""} opcoes={opcoesProjeto(projetos)} />
      </div>
      <Calendario name="inicio" rotulo="Começou em" ariaLabel="Começou em" defaultValue={g?.inicio ?? hojeIso()} placeholder="Escolha o dia" />
      <Calendario name="fim" rotulo="Parou em (se parou)" ariaLabel="Parou em" defaultValue={g?.fim} placeholder="Ainda pago" />
    </>
  );
}

const fmtPct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const textoTaxa = (r: Recebimento) =>
  r.taxa_pct !== null ? `${fmtPct.format(r.taxa_pct)}%` : r.taxa_centavos ? valorNoCampo(r.taxa_centavos) : "";

function CamposRecebimento({ r, projetos }: { r?: Recebimento; projetos: ProjetoOpcao[] }) {
  return (
    <>
      <label className="sm:col-span-2">
        <span className={rotulo}>Do que é</span>
        <input
          name="descricao"
          defaultValue={r?.descricao}
          placeholder="Ex.: entrada do site, mensalidade de janeiro"
          maxLength={200}
          required
          className={campo}
        />
      </label>
      <CampoValor defaultValue={r?.valor_centavos} titulo="Valor total" />
      <label>
        <span className={rotulo}>Taxa da plataforma (opcional)</span>
        <input
          name="taxa"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ex.: 4,99% ou 2,50"
          maxLength={16}
          pattern="[0-9., %]*"
          title="Em reais (2,50) ou em porcentagem (4,99%)"
          defaultValue={r ? textoTaxa(r) : undefined}
          className={`${campo} font-mono`}
        />
      </label>
      <label>
        <span className={rotulo}>Quem paga (opcional)</span>
        <input name="pagador" defaultValue={r?.pagador} placeholder="Nome do cliente" maxLength={80} className={campo} />
      </label>
      <Escolha name="projeto" rotulo="Projeto" defaultValue={r?.projeto_slug ?? ""} opcoes={opcoesProjeto(projetos)} />
      <Calendario name="vencimento" rotulo="Vence em" ariaLabel="Vence em" defaultValue={r?.vencimento} placeholder="Sem data" />
      <Calendario name="pago_em" rotulo="Pagou tudo em" ariaLabel="Pagou tudo em" defaultValue={r?.pago_marcado} placeholder="Ainda não pagou tudo" />
    </>
  );
}

// ─── Botões do topo ────────────────────────────────────────────────────────

export function NovoGasto({ projetos }: { projetos: ProjetoOpcao[] }) {
  return (
    <JanelaForm
      titulo="Anotar gasto"
      sub="Domínio, servidor, plano pago… Se repete, ele entra sozinho na conta de cada mês."
      icone={<ArrowUpRight className="size-5" />}
      classeBotao={botaoSecundario}
      botao={
        <>
          <ArrowUpRight className="size-4 text-rose-300" /> Anotar gasto
        </>
      }
    >
      <FormAcao acao={criarGasto} limparAoSalvar className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CamposGasto projetos={projetos} />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao} pendente="Anotando…">
            <Check className="size-4" /> Anotar gasto
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}

export function NovoRecebimento({ projetos }: { projetos: ProjetoOpcao[] }) {
  return (
    <JanelaForm
      titulo="Anotar recebimento"
      sub="Um pagamento que já entrou ou que ainda vai entrar. Se vai pagar parcelado, anote o total e depois use “Recebi uma parte”."
      icone={<ArrowDownLeft className="size-5" />}
      classeBotao={botao}
      botao={
        <>
          <ArrowDownLeft className="size-4" /> Anotar recebimento
        </>
      }
    >
      <FormAcao acao={criarRecebimento} limparAoSalvar className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CamposRecebimento projetos={projetos} />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao} pendente="Anotando…">
            <Check className="size-4" /> Anotar recebimento
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}

// ─── Linhas ────────────────────────────────────────────────────────────────

function DoProjeto({ nome, slug, logo }: { nome: string | null; slug: string | null; logo: string | null }) {
  if (!slug || !nome) return <span>Geral</span>;
  return (
    <Link href={`/painel/projetos/${slug}`} className="relative z-[2] inline-flex items-center gap-1.5 hover:text-texto">
      <LogoProjeto logo={logo} nome={nome} tamanho={16} />
      {nome}
    </Link>
  );
}

function Editar({ children }: { children: React.ReactNode }) {
  return (
    <details className="pn-sanfona mt-1 sm:ml-12">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1.5 text-[11px] text-apagado hover:text-texto">
        <Pencil className="size-3" /> Editar
      </summary>
      {children}
    </details>
  );
}

const recente = (d: Date | string) => Date.now() - new Date(d).getTime() < 20_000;

/** Botões da linha: ficam embaixo do valor e aparecem ao passar o mouse. */
const classeAcoes =
  "flex items-center gap-1 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100";

/** Janela para anotar uma parte de um pagamento parcelado. */
function ReceberParte({ r }: { r: Recebimento }) {
  return (
    <JanelaForm
      titulo="Recebi uma parte"
      sub={`#${r.numero} ${r.descricao}: falta ${reais(r.falta_centavos)} de ${reais(r.valor_centavos)}.`}
      icone={<HandCoins className="size-5" />}
      classeBotao={`${botaoPequeno} whitespace-nowrap`}
      botao={
        <>
          <HandCoins className="size-3" />
          <span className="min-[400px]:hidden">Uma parte</span>
          <span className="hidden min-[400px]:inline">Recebi uma parte</span>
        </>
      }
    >
      <FormAcao acao={receberParte} limparAoSalvar className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="hidden" name="_recebimento" value={r.id} />
        <CampoValor titulo="Quanto entrou" />
        <Calendario name="pago_em" rotulo="Quando entrou" ariaLabel="Quando entrou" defaultValue={hojeIso()} placeholder="Hoje" />
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
          <FecharJanela className={botaoSecundario}>Cancelar</FecharJanela>
          <Enviar className={botao} pendente="Anotando…">
            <Check className="size-4" /> Anotar parte
          </Enviar>
        </div>
      </FormAcao>
    </JanelaForm>
  );
}

/** Quanto já entrou de um pagamento parcelado e cada parte, com data. */
function Partes({ r }: { r: Recebimento }) {
  const pago = !!r.pago_em;
  const parte = r.valor_centavos > 0 ? r.recebido_centavos / r.valor_centavos : 0;
  return (
    <div className="mt-2 max-w-md">
      {!pago && (
        <>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={`Já entrou ${Math.round(parte * 100)}%`}>
            <div className="pn-barra h-full w-full rounded-full bg-emerald-400" style={{ scale: `${Math.max(parte, 0.015)} 1` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-apagado">
            Já entrou <span className="font-mono text-emerald-300">{reais(r.recebido_centavos)}</span> de {reais(r.valor_centavos)} · falta{" "}
            <span className="font-mono text-amber-200">{reais(r.falta_centavos)}</span>
          </p>
        </>
      )}
      <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Partes que já entraram">
        {r.partes.map((x, i) => (
          <li key={x.id} className="flex items-center gap-1 rounded-full border border-borda bg-white/[0.03] py-0.5 pr-0.5 pl-2.5 text-[11px] text-suave">
            <span className="text-apagado">{i + 1}ª</span>
            <span className="font-mono text-texto tabular-nums">{reais(x.valor_centavos)}</span>
            <span className="text-apagado">{dataCurta(x.pago_em)}</span>
            <form action={excluirParte}>
              <input type="hidden" name="_parte" value={x.id} />
              <Confirmar
                pergunta={`Apagar a ${i + 1}ª parte (${reais(x.valor_centavos)}) do #${r.numero}?`}
                className="grid size-6 place-items-center rounded-full text-apagado hover:bg-white/[0.06] hover:text-rose-300"
              >
                <X className="size-3" />
                <span className="sr-only">Apagar esta parte</span>
              </Confirmar>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LinhaRecebimento({ r, projetos }: { r: Recebimento; projetos: ProjetoOpcao[] }) {
  const pago = !!r.pago_em;
  const temPartes = r.partes.length > 0;
  // Quitado pelas partes: para desfazer, apaga uma parte.
  const pagoPorPartes = pago && !r.pago_marcado;
  return (
    <li className="pn-linha group relative rounded-xl border border-transparent px-2 py-2.5 hover:border-borda hover:bg-white/[0.02]" data-nova={recente(r.criado_em) ? "" : undefined}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 sm:flex-nowrap">
        {pagoPorPartes ? (
          <span
            title="Pago em partes. Para desfazer, apague uma parte."
            className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
          >
            <Check className="size-4" />
          </span>
        ) : (
          <form action={marcarRecebido}>
            <input type="hidden" name="_recebimento" value={r.id} />
            <input type="hidden" name="recebido" value={pago ? "nao" : "sim"} />
            <BotaoAcao
              title={pago ? "Desfazer: ainda não pagou" : temPartes ? "Recebi o resto hoje" : "Recebi tudo hoje"}
              className={`pn-check relative mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border ${
                pago
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-zinc-600 text-apagado hover:border-emerald-400 hover:text-emerald-300"
              }`}
            >
              {pago ? <Check className="size-4" /> : <CircleDollarSign className="size-4" />}
              <span className="sr-only">{pago ? `Desfazer o pagamento de ${r.descricao}` : `Marcar ${r.descricao} como recebido`}</span>
            </BotaoAcao>
          </form>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-sm text-texto">
            <span className="mr-1.5 font-mono text-xs text-apagado">#{r.numero}</span>
            {r.descricao}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-apagado">
            <DoProjeto nome={r.projeto_nome} slug={r.projeto_slug} logo={r.projeto_logo} />
            {r.pagador && <span className="text-suave">{r.pagador}</span>}
            {pago ? (
              <span className="text-emerald-300/90">
                {temPartes ? `Pago em ${r.partes.length + (r.pago_marcado ? 1 : 0)} partes · fechou ` : "Pagou "}
                {dataCurta(r.pago_em)}
              </span>
            ) : r.vencimento ? (
              <span className={r.atrasado ? "font-medium text-rose-300" : ""}>
                {r.atrasado ? "Atrasado · venceu " : "Vence "}
                {dataCurta(r.vencimento)}
              </span>
            ) : (
              <span>Sem data</span>
            )}
            {r.taxa_centavos > 0 && (
              <span>
                Taxa <span className="font-mono text-rose-300/90">{reais(r.taxa_centavos)}</span>
                {r.taxa_pct !== null && ` (${fmtPct.format(r.taxa_pct)}%)`} · fica{" "}
                <span className="font-mono text-suave">{reais(r.valor_centavos - r.taxa_centavos)}</span>
              </span>
            )}
          </div>
          {temPartes && <Partes r={r} />}
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-2 min-[360px]:pl-12 sm:w-auto sm:flex-col sm:items-end sm:gap-1.5 sm:pl-0">
          <p className={`font-mono text-sm font-medium tabular-nums ${pago ? "text-emerald-300" : "text-texto"}`}>{reais(r.valor_centavos)}</p>
          <div className={classeAcoes}>
            {!pago && <ReceberParte r={r} />}
            <form action={excluirRecebimento}>
              <input type="hidden" name="_recebimento" value={r.id} />
              <Confirmar pergunta={`Excluir o recebimento #${r.numero}?`} className={botaoPequeno}>
                <Trash2 className="size-3" />
                <span className="sr-only">Excluir</span>
              </Confirmar>
            </form>
          </div>
        </div>
      </div>
      <Editar>
        <FormAcao acao={editarRecebimento} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input type="hidden" name="_recebimento" value={r.id} />
          <CamposRecebimento r={r} projetos={projetos} />
          <div className="flex justify-end sm:col-span-2">
            <Enviar className={botao}>Salvar</Enviar>
          </div>
        </FormAcao>
      </Editar>
    </li>
  );
}

export function LinhaGasto({ g, projetos }: { g: Gasto; projetos: ProjetoOpcao[] }) {
  const repete = g.frequencia !== "unico";
  const futuro = g.inicio > hojeIso();
  return (
    <li className="pn-linha group relative rounded-xl border border-transparent px-2 py-2.5 hover:border-borda hover:bg-white/[0.02]" data-nova={recente(g.criado_em) ? "" : undefined}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 sm:flex-nowrap">
        <span
          aria-hidden
          className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border ${
            g.ativo ? "border-rose-400/40 bg-rose-400/10 text-rose-300" : "border-zinc-700 text-apagado"
          }`}
        >
          <Receipt className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm ${g.ativo || !repete ? "text-texto" : "text-apagado"}`}>
            <span className="mr-1.5 font-mono text-xs text-apagado">#{g.numero}</span>
            {g.descricao}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-apagado">
            <DoProjeto nome={g.projeto_nome} slug={g.projeto_slug} logo={g.projeto_logo} />
            {!repete ? (
              <span>Pago uma vez em {dataCurta(g.inicio)}</span>
            ) : futuro ? (
              <span>Começa em {dataCurta(g.inicio)}</span>
            ) : g.ativo ? (
              <span>Desde {mesAno(g.inicio)}</span>
            ) : (
              <span>
                De {mesAno(g.inicio)} até {mesAno(g.fim ?? g.inicio)}
              </span>
            )}
            {repete && g.vezes > 0 && (
              <span>
                Já saiu <span className="font-mono text-suave">{reais(g.total_centavos)}</span>
              </span>
            )}
            {g.criado_por === "claude" && <span>Anotado pelo <span className="text-orange-300/90">Claude</span> · {quando(g.criado_em)}</span>}
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-2 min-[360px]:pl-12 sm:w-auto sm:flex-col sm:items-end sm:gap-1.5 sm:pl-0">
          <p className="font-mono text-sm font-medium tabular-nums text-texto sm:text-right">
            {reais(g.valor_centavos)}
            {repete && <span className="ml-1 font-sans text-[11px] font-normal text-apagado">{g.frequencia === "mensal" ? "por mês" : "por ano"}</span>}
          </p>
          <div className={classeAcoes}>
            {repete && !futuro && (
              <form action={encerrarGasto}>
                <input type="hidden" name="_gasto" value={g.id} />
                {!g.ativo && <input type="hidden" name="reabrir" value="1" />}
                <BotaoAcao className={botaoPequeno} title={g.ativo ? "Parei de pagar hoje" : "Voltei a pagar"}>
                  {g.ativo ? <Power className="size-3" /> : <Undo2 className="size-3" />}
                  <span className="sr-only sm:not-sr-only">{g.ativo ? "Parei de pagar" : "Voltei a pagar"}</span>
                </BotaoAcao>
              </form>
            )}
            <form action={excluirGasto}>
              <input type="hidden" name="_gasto" value={g.id} />
              <Confirmar pergunta={`Excluir o gasto #${g.numero}?`} className={botaoPequeno}>
                <Trash2 className="size-3" />
                <span className="sr-only">Excluir</span>
              </Confirmar>
            </form>
          </div>
        </div>
      </div>
      <Editar>
        <FormAcao acao={editarGasto} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input type="hidden" name="_gasto" value={g.id} />
          <CamposGasto g={g} projetos={projetos} />
          <div className="flex justify-end sm:col-span-2">
            <Enviar className={botao}>Salvar</Enviar>
          </div>
        </FormAcao>
      </Editar>
    </li>
  );
}
