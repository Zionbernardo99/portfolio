import Link from "next/link";
import type { ReactNode } from "react";
import { rotulos, type Projeto, type Tarefa } from "@/painel/dados";
import type { Tom } from "@/painel/servicos";

export function Titulo({ children, sub, acao }: { children: ReactNode; sub?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-texto sm:text-3xl">{children}</h1>
        {sub && <p className="mt-1 text-sm text-suave">{sub}</p>}
      </div>
      {acao}
    </div>
  );
}

export function Cartao({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={`scroll-mt-20 rounded-2xl border border-borda bg-superficie/80 p-5 ${className}`}>
      {children}
    </div>
  );
}

export function Subtitulo({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-base font-semibold text-texto">{children}</h2>
      {acao}
    </div>
  );
}

const corSituacao: Record<Projeto["situacao"], string> = {
  ideia: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  em_andamento: "bg-violeta/15 text-violet-300 ring-violeta/30",
  pausado: "bg-zinc-400/10 text-zinc-300 ring-zinc-400/20",
  no_ar: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  entregue: "bg-ciano/10 text-cyan-300 ring-ciano/20",
  arquivado: "bg-zinc-600/10 text-zinc-500 ring-zinc-600/20",
};

export function Pilula({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>
      {children}
    </span>
  );
}

export function SituacaoProjeto({ situacao }: { situacao: Projeto["situacao"] }) {
  return <Pilula className={corSituacao[situacao]}>{rotulos.situacao[situacao]}</Pilula>;
}

const corTom: Record<Tom, string> = {
  ok: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  alerta: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  erro: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
  neutro: "bg-zinc-400/10 text-zinc-300 ring-zinc-400/20",
};

export function Estado({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return (
    <Pilula className={corTom[tom]}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </Pilula>
  );
}

const corPrioridade: Record<Tarefa["prioridade"], string> = {
  alta: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
  normal: "bg-zinc-400/10 text-zinc-300 ring-zinc-400/20",
  baixa: "bg-zinc-600/10 text-zinc-500 ring-zinc-600/20",
};

export function Prioridade({ prioridade }: { prioridade: Tarefa["prioridade"] }) {
  if (prioridade === "normal") return null;
  return <Pilula className={corPrioridade[prioridade]}>{rotulos.prioridade[prioridade]}</Pilula>;
}

export function Progresso({ valor, fino = false }: { valor: number; fino?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`flex-1 overflow-hidden rounded-full bg-white/[0.06] ${fino ? "h-1" : "h-1.5"}`}
        role="progressbar"
        aria-valuenow={valor}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="pn-barra h-full w-full rounded-full bg-gradient-to-r from-violeta to-ciano" style={{ scale: `${valor / 100} 1` }} />
      </div>
      <span className="w-9 text-right font-mono text-xs text-suave">{valor}%</span>
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-borda px-4 py-6 text-center text-sm text-apagado">{children}</p>;
}

export function LinkTexto({ href, children }: { href: string; children: ReactNode }) {
  const externo = href.startsWith("http");
  return (
    <Link
      href={href}
      className="text-violet-300 underline-offset-4 hover:underline"
      {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </Link>
  );
}

const fmtData = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short" });
const fmtDataAno = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** "hoje 14:32", "ontem", "12 de dez." */
export function quando(data: Date | string | null | undefined) {
  if (!data) return "";
  const d = typeof data === "string" ? new Date(data) : data;
  const agora = new Date();
  const dia = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const ontem = new Date(agora.getTime() - 86400000);
  if (dia(d) === dia(agora)) return `hoje ${fmtHora.format(d)}`;
  if (dia(d) === dia(ontem)) return `ontem ${fmtHora.format(d)}`;
  return d.getFullYear() === agora.getFullYear() ? fmtData.format(d) : fmtDataAno.format(d);
}

/** Data "AAAA-MM-DD" (prazo) para "16 de fev." */
export function dataCurta(iso: string | null) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d, 12));
  return dt.getUTCFullYear() === new Date().getFullYear()
    ? fmtData.format(dt)
    : fmtDataAno.format(dt);
}

export const hojeIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export const campoBase =
  "rounded-xl border border-borda bg-white/[0.03] px-3 py-2 text-sm text-texto placeholder:text-apagado focus:border-violeta/60 focus:outline-none focus:ring-2 focus:ring-violeta/20";
export const campo = `w-full ${campoBase}`;
export const rotulo = "mb-1 block text-xs font-medium text-suave";
export const botao =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violeta to-ciano px-4 py-2 text-sm font-semibold text-white pn-botao disabled:opacity-50";
export const botaoSecundario =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-borda bg-white/[0.03] px-3 py-2 text-sm font-medium text-texto pn-apertar pn-botao-leve hover:bg-white/[0.07] disabled:opacity-50";
export const botaoPequeno =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-borda bg-white/[0.03] px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-medium text-suave pn-apertar pn-botao-leve hover:bg-white/[0.08] hover:text-texto";
