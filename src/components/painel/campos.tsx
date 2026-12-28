"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";

/*
 * Lista de opções e calendário do painel, no lugar dos nativos do navegador.
 * Abrem por cima de tudo (popover do navegador), saem do próprio botão e
 * fecham ao clicar fora ou apertar Esc. O valor vai num campo escondido, então
 * os formulários continuam iguais.
 */

const caixa =
  "flex w-full items-center gap-2 rounded-xl border border-borda bg-white/[0.03] px-3 py-2 text-left text-sm text-texto pn-campo";
const caixaPequena =
  "flex items-center gap-1.5 rounded-lg border border-borda bg-white/[0.03] px-2.5 py-1 text-left text-xs text-texto pn-campo";

/** Abre, posiciona e fecha o painel flutuante junto do botão. */
function useFlutuante() {
  const gatilho = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);

  const posicionar = useCallback(() => {
    const g = gatilho.current;
    const p = painel.current;
    if (!g || !p) return;
    const r = g.getBoundingClientRect();
    p.style.minWidth = `${Math.max(r.width, 0)}px`;
    const alt = p.offsetHeight;
    const larg = p.offsetWidth;
    const embaixo = r.bottom + 6 + alt <= innerHeight - 8 || r.top - 6 - alt < 8;
    p.style.top = `${embaixo ? r.bottom + 6 : r.top - 6 - alt}px`;
    p.style.left = `${Math.min(Math.max(8, r.left), innerWidth - larg - 8)}px`;
    p.dataset.lado = embaixo ? "baixo" : "cima";
  }, []);

  useEffect(() => {
    const p = painel.current;
    if (!p) return;
    const mudou = (e: Event) => {
      const novo = (e as ToggleEvent).newState === "open";
      setAberto(novo);
      if (!novo && p.contains(document.activeElement)) gatilho.current?.focus();
    };
    p.addEventListener("toggle", mudou);
    return () => p.removeEventListener("toggle", mudou);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const seguir = () => posicionar();
    addEventListener("resize", seguir);
    addEventListener("scroll", seguir, true);
    return () => {
      removeEventListener("resize", seguir);
      removeEventListener("scroll", seguir, true);
    };
  }, [aberto, posicionar]);

  const abrir = useCallback(() => {
    const p = painel.current;
    if (!p || p.matches(":popover-open")) return;
    p.showPopover();
    posicionar();
  }, [posicionar]);
  const fechar = useCallback(() => {
    const p = painel.current;
    if (p?.matches(":popover-open")) p.hidePopover();
  }, []);

  return { gatilho, painel, aberto, abrir, fechar };
}

/** Volta ao valor inicial quando o formulário é limpo depois de salvar. */
function useAoLimpar(campo: React.RefObject<HTMLInputElement | null>, voltar: () => void) {
  useEffect(() => {
    const form = campo.current?.form;
    if (!form) return;
    const limpar = () => voltar();
    form.addEventListener("reset", limpar);
    return () => form.removeEventListener("reset", limpar);
  }, [campo, voltar]);
}

// ─── Lista de opções ───────────────────────────────────────────────────────

export type Opcao = { valor: string; rotulo: string; cor?: string; desligada?: boolean };

export function Escolha({
  name,
  opcoes,
  defaultValue,
  rotulo,
  ariaLabel,
  placeholder = "Escolha…",
  pequeno = false,
  autoEnviar = false,
  className = "",
}: {
  name: string;
  opcoes: Opcao[];
  defaultValue?: string;
  rotulo?: string;
  ariaLabel?: string;
  placeholder?: string;
  pequeno?: boolean;
  autoEnviar?: boolean;
  className?: string;
}) {
  const inicial = defaultValue ?? opcoes[0]?.valor ?? "";
  const [valor, setValor] = useState(inicial);
  const campo = useRef<HTMLInputElement>(null);
  const { gatilho, painel, aberto, abrir, fechar } = useFlutuante();
  const id = useId();
  const atual = opcoes.find((o) => o.valor === valor);
  const voltar = useCallback(() => setValor(inicial), [inicial]);
  useAoLimpar(campo, voltar);

  function focarOpcao(qual: "atual" | "primeira" | "ultima" | 1 | -1) {
    const itens = [...(painel.current?.querySelectorAll<HTMLButtonElement>("[role=option]:not(:disabled)") ?? [])];
    if (!itens.length) return;
    const agora = itens.indexOf(document.activeElement as HTMLButtonElement);
    let i = itens.findIndex((b) => b.dataset.valor === valor);
    if (qual === "primeira") i = 0;
    else if (qual === "ultima") i = itens.length - 1;
    else if (qual === 1 || qual === -1) i = Math.min(itens.length - 1, Math.max(0, (agora < 0 ? i : agora) + qual));
    itens[Math.max(0, i)].focus();
  }

  function abrirE(qual: Parameters<typeof focarOpcao>[0]) {
    abrir();
    requestAnimationFrame(() => focarOpcao(qual));
  }

  function escolher(v: string) {
    flushSync(() => setValor(v));
    fechar();
    if (autoEnviar && v !== valor) campo.current?.form?.requestSubmit();
  }

  function teclaNoBotao(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      abrirE("atual");
    }
  }
  function teclaNaLista(e: KeyboardEvent) {
    const mapa: Record<string, Parameters<typeof focarOpcao>[0]> = { ArrowDown: 1, ArrowUp: -1, Home: "primeira", End: "ultima" };
    if (e.key in mapa) {
      e.preventDefault();
      focarOpcao(mapa[e.key]);
    } else if (e.key === "Tab") fechar();
  }

  return (
    <div className={`relative ${pequeno ? "" : "w-full"} ${className}`}>
      {rotulo && (
        <span id={`${id}-r`} className="mb-1 block text-xs font-medium text-suave">
          {rotulo}
        </span>
      )}
      <input ref={campo} type="hidden" name={name} value={valor} />
      <button
        ref={gatilho}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={`${id}-l`}
        aria-labelledby={rotulo ? `${id}-r ${id}-v` : undefined}
        aria-label={!rotulo && ariaLabel ? `${ariaLabel}: ${atual?.rotulo ?? placeholder}` : undefined}
        data-aberto={aberto || undefined}
        onClick={() => (aberto ? fechar() : abrirE("atual"))}
        onKeyDown={teclaNoBotao}
        className={pequeno ? caixaPequena : caixa}
      >
        {atual?.cor && <span aria-hidden className={`size-2 shrink-0 rounded-full ${atual.cor}`} />}
        <span id={`${id}-v`} className={`min-w-0 flex-1 truncate ${atual ? "" : "text-apagado"}`}>
          {atual?.rotulo ?? placeholder}
        </span>
        <ChevronDown aria-hidden className={`pn-seta shrink-0 text-suave ${pequeno ? "size-3" : "size-4"}`} />
      </button>
      <div
        ref={painel}
        id={`${id}-l`}
        popover="auto"
        role="listbox"
        aria-labelledby={rotulo ? `${id}-r` : undefined}
        aria-label={!rotulo ? ariaLabel : undefined}
        onKeyDown={teclaNaLista}
        // Um clique dentro não pode "voltar" para o <label> que envolve o campo.
        onClick={(e) => e.preventDefault()}
        className="pn-flutuante painel max-h-72 overflow-y-auto rounded-xl border border-borda bg-[#15151c] p-1 text-texto shadow-2xl shadow-black/50"
      >
        {opcoes.map((o, i) => (
          <button
            key={o.valor}
            type="button"
            role="option"
            aria-selected={o.valor === valor}
            data-valor={o.valor}
            disabled={o.desligada}
            onClick={() => escolher(o.valor)}
            style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
            className="pn-opcao flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm whitespace-nowrap text-texto outline-none disabled:opacity-40 aria-selected:text-white"
          >
            {o.cor && <span aria-hidden className={`size-2 shrink-0 rounded-full ${o.cor}`} />}
            <span className="flex-1">{o.rotulo}</span>
            <Check aria-hidden className={`size-3.5 text-violet-300 ${o.valor === valor ? "" : "invisible"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Calendário ────────────────────────────────────────────────────────────

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const DIAS_NOME = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const iso = (a: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(a, m, d));
  return dt.toISOString().slice(0, 10);
};
const partes = (s: string) => {
  const [a, m, d] = s.split("-").map(Number);
  return { a, m: m - 1, d };
};
const somarDias = (s: string, n: number) => {
  const { a, m, d } = partes(s);
  return iso(a, m, d + n);
};
const somarMeses = (s: string, n: number) => {
  const { a, m, d } = partes(s);
  const ultimo = new Date(Date.UTC(a, m + n + 1, 0)).getUTCDate();
  return iso(a, m + n, Math.min(d, ultimo));
};
const hoje = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const curta = (s: string) => {
  const { a, m, d } = partes(s);
  const ano = a !== partes(hoje()).a ? ` de ${a}` : "";
  return `${d} de ${MESES[m].slice(0, 3)}.${ano}`;
};

export function Calendario({
  name,
  defaultValue,
  rotulo,
  ariaLabel = "Prazo",
  placeholder = "Sem prazo",
  pequeno = false,
  className = "",
}: {
  name: string;
  defaultValue?: string | null;
  rotulo?: string;
  ariaLabel?: string;
  placeholder?: string;
  pequeno?: boolean;
  className?: string;
}) {
  const inicial = defaultValue ?? "";
  const [valor, setValor] = useState(inicial);
  const [foco, setFoco] = useState(() => inicial || hoje());
  const [direcao, setDirecao] = useState<"frente" | "tras" | "">("");
  const campo = useRef<HTMLInputElement>(null);
  const teclado = useRef(false);
  const { gatilho, painel, aberto, abrir, fechar } = useFlutuante();
  const id = useId();
  const voltar = useCallback(() => setValor(inicial), [inicial]);
  useAoLimpar(campo, voltar);

  const { a, m } = partes(foco);
  const primeiroDia = new Date(Date.UTC(a, m, 1)).getUTCDay();
  const dias = Array.from({ length: 42 }, (_, i) => iso(a, m, i - primeiroDia + 1));
  const hj = hoje();

  // Teclado: o foco segue o dia escolhido com as setas.
  useLayoutEffect(() => {
    if (!teclado.current) return;
    teclado.current = false;
    painel.current?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`)?.focus();
  }, [foco, painel]);

  function irPara(novo: string, pelaTecla = false) {
    const p = partes(novo);
    if (p.a !== a || p.m !== m) setDirecao(novo > foco ? "frente" : "tras");
    teclado.current = pelaTecla;
    setFoco(novo);
  }

  function abrirCalendario() {
    setDirecao("");
    setFoco(valor || hj);
    abrir();
    teclado.current = true;
    requestAnimationFrame(() => painel.current?.querySelector<HTMLButtonElement>("[data-dia][tabindex='0']")?.focus());
  }

  function escolher(v: string) {
    setValor(v);
    fechar();
  }

  function tecla(e: KeyboardEvent) {
    const passos: Record<string, () => string> = {
      ArrowLeft: () => somarDias(foco, -1),
      ArrowRight: () => somarDias(foco, 1),
      ArrowUp: () => somarDias(foco, -7),
      ArrowDown: () => somarDias(foco, 7),
      PageUp: () => somarMeses(foco, -1),
      PageDown: () => somarMeses(foco, 1),
    };
    if (e.key in passos && (e.target as HTMLElement).dataset.dia) {
      e.preventDefault();
      irPara(passos[e.key](), true);
    }
  }

  const nomeMes = `${MESES[m][0].toUpperCase()}${MESES[m].slice(1)} ${a}`;

  return (
    <div className={`relative ${pequeno ? "" : "w-full"} ${className}`}>
      {rotulo && (
        <span id={`${id}-r`} className="mb-1 block text-xs font-medium text-suave">
          {rotulo}
        </span>
      )}
      <input ref={campo} type="hidden" name={name} value={valor} />
      <button
        ref={gatilho}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label={`${rotulo ?? ariaLabel}: ${valor ? curta(valor) : placeholder}`}
        data-aberto={aberto || undefined}
        onClick={() => (aberto ? fechar() : abrirCalendario())}
        className={pequeno ? caixaPequena : caixa}
      >
        <CalendarDays aria-hidden className={`shrink-0 text-suave ${pequeno ? "size-3" : "size-4"}`} />
        <span className={`min-w-0 flex-1 truncate ${valor ? "" : "text-apagado"}`}>{valor ? curta(valor) : placeholder}</span>
        {valor && valor < hj && <span className="text-[10px] font-medium text-rose-300">passou</span>}
      </button>
      <div
        ref={painel}
        popover="auto"
        role="dialog"
        aria-label={`Escolher ${(rotulo ?? ariaLabel).toLowerCase()}`}
        onKeyDown={tecla}
        onClick={(e) => e.preventDefault()}
        className="pn-flutuante painel w-[17.5rem] rounded-2xl border border-borda bg-[#15151c] p-3 text-texto shadow-2xl shadow-black/50"
      >
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => irPara(somarMeses(foco, -1))} className="pn-icone grid size-8 place-items-center rounded-lg text-suave hover:bg-white/[0.07] hover:text-texto" aria-label="Mês anterior">
            <ChevronLeft className="size-4" />
          </button>
          <p className="font-display text-sm font-semibold" aria-live="polite">
            {nomeMes}
          </p>
          <button type="button" onClick={() => irPara(somarMeses(foco, 1))} className="pn-icone grid size-8 place-items-center rounded-lg text-suave hover:bg-white/[0.07] hover:text-texto" aria-label="Próximo mês">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-apagado" aria-hidden>
          {DIAS.map((d, i) => (
            <span key={i} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div key={`${a}-${m}`} data-direcao={direcao} role="grid" aria-label={nomeMes} className="pn-mes grid grid-cols-7 gap-0.5">
          {dias.map((d) => {
            const p = partes(d);
            const fora = p.m !== m;
            const escolhido = d === valor;
            return (
              <button
                key={d}
                type="button"
                data-dia={d}
                tabIndex={d === foco ? 0 : -1}
                aria-pressed={escolhido}
                aria-label={`${DIAS_NOME[new Date(Date.UTC(p.a, p.m, p.d)).getUTCDay()]}, ${p.d} de ${MESES[p.m]}${d === hj ? ", hoje" : ""}`}
                onClick={() => escolher(d)}
                onFocus={() => d !== foco && setFoco(d)}
                className={`pn-dia relative grid aspect-square place-items-center rounded-lg text-sm tabular-nums outline-none ${
                  escolhido
                    ? "bg-gradient-to-br from-violeta to-ciano font-semibold text-white"
                    : fora
                      ? "text-apagado/60 hover:bg-white/[0.05]"
                      : "text-texto hover:bg-white/[0.07]"
                } ${d === hj && !escolhido ? "ring-1 ring-violet-400/50 ring-inset" : ""}`}
              >
                {p.d}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-borda pt-3">
          <button type="button" onClick={() => escolher(hj)} className="pn-apertar rounded-lg bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-texto hover:bg-white/[0.1]">
            Hoje
          </button>
          <button type="button" onClick={() => escolher(somarDias(hj, 1))} className="pn-apertar rounded-lg bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-texto hover:bg-white/[0.1]">
            Amanhã
          </button>
          <button type="button" onClick={() => escolher(somarDias(hj, 7))} className="pn-apertar rounded-lg bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-texto hover:bg-white/[0.1]">
            Em 1 semana
          </button>
          {valor && (
            <button type="button" onClick={() => escolher("")} className="pn-apertar ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-suave hover:bg-white/[0.07] hover:text-rose-300" aria-label="Tirar o prazo">
              <X className="size-3" /> Tirar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Chave liga/desliga ────────────────────────────────────────────────────

export function Chave({ name, defaultChecked, children }: { name: string; defaultChecked?: boolean; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" role="switch" name={name} defaultChecked={defaultChecked} className="pn-chave" />
      {children}
    </label>
  );
}

// ─── Cores da marca ────────────────────────────────────────────────────────

const PALETA = [
  "#f87171", "#fb923c", "#fbbf24", "#facc15", "#a3e635", "#4ade80",
  "#34d399", "#2dd4bf", "#22d3ee", "#38bdf8", "#60a5fa", "#818cf8",
  "#a78bfa", "#c084fc", "#e879f9", "#f472b6", "#fb7185", "#e4e4e7",
];

/** Até 3 cores da marca do projeto, escolhidas numa paleta ou digitadas. */
export function Cores({ name, defaultValue = [], rotulo = "Cores da marca" }: { name: string; defaultValue?: string[]; rotulo?: string }) {
  const inicial = defaultValue.join(",");
  const [valor, setValor] = useState(inicial);
  const [digitada, setDigitada] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const { gatilho, painel, aberto, abrir, fechar } = useFlutuante();
  const voltar = useCallback(() => setValor(inicial), [inicial]);
  useAoLimpar(campo, voltar);
  const lista = valor ? valor.split(",") : [];
  const id = useId();

  function por(cor: string) {
    const c = cor.trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(c) || lista.includes(c) || lista.length >= 3) return;
    setValor([...lista, c].join(","));
    setDigitada("");
    if (lista.length + 1 >= 3) fechar();
  }

  return (
    <div className="w-full">
      <span id={`${id}-r`} className="mb-1 block text-xs font-medium text-suave">
        {rotulo} <span className="text-apagado">(até 3, para o efeito do cartão)</span>
      </span>
      <input ref={campo} type="hidden" name={name} value={valor} />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby={`${id}-r`}>
        {lista.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValor(lista.filter((x) => x !== c).join(","))}
            className="pn-cor group relative flex items-center gap-2 rounded-xl border border-borda bg-white/[0.03] py-1.5 pr-2.5 pl-1.5 font-mono text-xs text-texto hover:border-rose-400/50"
            aria-label={`Tirar a cor ${c}`}
          >
            <span className="size-5 rounded-lg ring-1 ring-white/15" style={{ background: c }} />
            {c}
            <X aria-hidden className="size-3 text-apagado group-hover:text-rose-300" />
          </button>
        ))}
        {lista.length > 1 && (
          <span aria-hidden className="h-5 w-16 rounded-full" style={{ background: `linear-gradient(90deg, ${lista.join(", ")})` }} />
        )}
        {lista.length < 3 && (
          <button
            ref={gatilho}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={aberto}
            data-aberto={aberto || undefined}
            onClick={() => (aberto ? fechar() : abrir())}
            className="pn-campo rounded-xl border border-dashed border-borda px-3 py-1.5 text-xs text-suave hover:text-texto"
          >
            + Cor
          </button>
        )}
      </div>
      <div
        ref={painel}
        popover="auto"
        role="dialog"
        aria-label="Escolher cor"
        onClick={(e) => e.preventDefault()}
        className="pn-flutuante painel w-64 rounded-2xl border border-borda bg-[#15151c] p-3 text-texto shadow-2xl shadow-black/50"
      >
        <div className="grid grid-cols-6 gap-1.5">
          {PALETA.map((c, i) => (
            <button
              key={c}
              type="button"
              onClick={() => por(c)}
              disabled={lista.includes(c)}
              aria-label={c}
              style={{ background: c, "--i": Math.min(i, 8) } as React.CSSProperties}
              className="pn-opcao pn-amostra aspect-square rounded-lg ring-1 ring-white/10 disabled:opacity-30"
            />
          ))}
        </div>
        <div className="mt-3 flex gap-1.5 border-t border-borda pt-3">
          <input
            value={digitada}
            onChange={(e) => setDigitada(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), por(digitada))}
            placeholder="#00aaff"
            maxLength={7}
            aria-label="Cor em #rrggbb"
            className="min-w-0 flex-1 rounded-lg border border-borda bg-white/[0.03] px-2.5 py-1.5 font-mono text-xs text-texto outline-none focus:border-violeta/60"
          />
          <button type="button" onClick={() => por(digitada)} className="pn-apertar rounded-lg bg-white/[0.07] px-3 text-xs font-medium hover:bg-white/[0.12]">
            Pôr
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Dinheiro ──────────────────────────────────────────────────────────────

const fmtNumero = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Os dígitos viram centavos: 9 → 0,09; 946 → 9,46. */
const formatar = (centavos: number | null) => (centavos === null ? "" : fmtNumero.format(centavos / 100));

/**
 * Campo de valor em reais que já formata enquanto digita, como no app do
 * banco. Com `porcentagem`, ganha a troca entre R$ e % (taxa da plataforma).
 * O que vai no formulário é "9,46" ou "4,99%", num campo escondido.
 */
export function CampoDinheiro({
  name,
  rotulo,
  defaultCentavos,
  defaultPct,
  porcentagem = false,
  required = false,
  classeCampo,
  classeRotulo,
}: {
  name: string;
  rotulo: string;
  defaultCentavos?: number | null;
  defaultPct?: number | null;
  porcentagem?: boolean;
  required?: boolean;
  classeCampo: string;
  classeRotulo: string;
}) {
  const inicial = () => ({
    pct: porcentagem && defaultPct != null,
    centavos: defaultPct != null ? Math.round(defaultPct * 100) : defaultCentavos || null,
  });
  const [estado, setEstado] = useState(inicial);
  const campo = useRef<HTMLInputElement>(null);
  const id = useId();

  // O formulário limpa sozinho depois de salvar: o campo volta junto.
  useEffect(() => {
    const form = campo.current?.form;
    if (!form) return;
    const voltar = () => setEstado(inicial());
    form.addEventListener("reset", voltar);
    return () => form.removeEventListener("reset", voltar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maximo = estado.pct ? 9999 : 1_000_000_000;
  const mudar = (texto: string) => {
    const digitos = texto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10);
    const c = digitos ? Number(digitos) : null;
    if (c !== null && c > maximo) return;
    setEstado((e) => ({ ...e, centavos: c }));
  };
  const enviado = estado.centavos === null ? "" : `${formatar(estado.centavos)}${estado.pct ? "%" : ""}`;
  const trocar = (pct: boolean) => {
    setEstado((e) => ({ pct, centavos: pct && e.centavos !== null && e.centavos > 9999 ? null : e.centavos }));
    campo.current?.focus();
  };

  return (
    <div>
      <label htmlFor={id} className={classeRotulo}>
        {rotulo}
      </label>
      <span className="relative block">
        {!estado.pct && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-apagado">R$</span>}
        <input
          ref={campo}
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0,00"
          required={required}
          value={formatar(estado.centavos)}
          onChange={(e) => mudar(e.target.value)}
          className={`${classeCampo} ${estado.pct ? "" : "pl-9"} font-mono tabular-nums ${porcentagem ? "pr-[5.5rem]" : ""}`}
        />
        {porcentagem && (
          <span className="absolute inset-y-1 right-1 flex rounded-lg border border-borda bg-black/20 p-0.5 text-xs" role="group" aria-label="Taxa em">
            {[false, true].map((pct) => (
              <button
                key={String(pct)}
                type="button"
                aria-pressed={estado.pct === pct}
                onClick={() => trocar(pct)}
                className={`rounded-md px-2 font-medium transition-colors duration-150 ${
                  estado.pct === pct ? "bg-white/[0.1] text-texto" : "text-apagado hover:text-texto"
                }`}
              >
                {pct ? "%" : "R$"}
              </button>
            ))}
          </span>
        )}
        <input type="hidden" name={name} value={enviado} />
      </span>
    </div>
  );
}
