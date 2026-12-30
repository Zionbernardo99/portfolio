"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { LoaderCircle, MoreHorizontal, Play, Power, RotateCw, Trash2, X } from "lucide-react";
import { controlarApp } from "@/app/painel/acoes";

type Acao = "ligar" | "desligar" | "reiniciar" | "apagar";
type Aviso = { tipo: "ok" | "erro"; texto: string };
const EVENTO = "pn-controle-app";

const PERGUNTA: Record<Exclude<Acao, "apagar">, (n: string) => string> = {
  ligar: (n) => `Ligar ${n}?`,
  desligar: (n) => `Desligar ${n}? O site dele sai do ar até você ligar de novo.`,
  reiniciar: (n) => `Reiniciar ${n}? Ele fica fora do ar por alguns segundos.`,
};
const BOTAO: Record<Acao, string> = { ligar: "Ligar", desligar: "Desligar", reiniciar: "Reiniciar", apagar: "Apagar" };

/**
 * Menu "…" de um app da VPS: ligar ou desligar, reiniciar e apagar, tudo
 * pelo Coolify. Sempre pergunta antes; apagar pede para escrever o nome.
 */
export function ControleApp({ uuid, nome, rodando }: { uuid: string; nome: string; rodando: boolean }) {
  const menu = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [pedido, setPedido] = useState<Acao | null>(null);
  const [digitado, setDigitado] = useState("");
  const [enviando, iniciar] = useTransition();

  useEffect(() => {
    const m = menu.current;
    if (!m) return;
    const mudou = (e: Event) => {
      const novo = (e as ToggleEvent).newState === "open";
      setAberto(novo);
      if (!novo && m.contains(document.activeElement)) botao.current?.focus();
    };
    m.addEventListener("toggle", mudou);
    return () => m.removeEventListener("toggle", mudou);
  }, []);

  useEffect(() => {
    if (pedido && janela.current && !janela.current.open) janela.current.showModal();
  }, [pedido]);

  /** Abre embaixo do "…" ou, no botão direito, onde o mouse está. */
  const abrir = useCallback((ponto?: { x: number; y: number }) => {
    const m = menu.current;
    const b = botao.current;
    if (!m || !b || b.disabled) return;
    if (m.matches(":popover-open")) m.hidePopover();
    m.showPopover();
    const r = b.getBoundingClientRect();
    const [x, cima, baixo] = ponto ? [ponto.x + m.offsetWidth, ponto.y, ponto.y] : [r.right, r.top - 6, r.bottom + 6];
    const embaixo = baixo + m.offsetHeight <= innerHeight - 8;
    m.style.left = `${Math.max(8, Math.min(x - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${embaixo ? baixo : Math.max(8, cima - m.offsetHeight)}px`;
    m.style.transformOrigin = `${ponto ? "left" : "right"} ${embaixo ? "top" : "bottom"}`;
    requestAnimationFrame(() => m.querySelector<HTMLElement>("[role=menuitem]")?.focus());
  }, []);

  // Botão direito em qualquer lugar da linha do app abre o mesmo menu.
  useEffect(() => {
    const linha = botao.current?.closest("li");
    if (!linha) return;
    const direito = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")) return;
      e.preventDefault();
      // Pelo teclado (Shift+F10) não tem posição: abre no "…".
      abrir(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined);
    };
    linha.addEventListener("contextmenu", direito);
    return () => linha.removeEventListener("contextmenu", direito);
  }, [abrir]);

  function escolher(a: Acao) {
    menu.current?.hidePopover();
    setDigitado("");
    setPedido(a);
  }

  const fecharJanela = () => janela.current?.close();

  function confirmar() {
    const a = pedido;
    if (!a) return;
    fecharJanela();
    iniciar(async () => {
      const r = await controlarApp(uuid, a, a === "apagar" ? digitado : "");
      // O aviso fica fora da linha: a linha some quando o app é apagado.
      dispatchEvent(new CustomEvent<Aviso>(EVENTO, { detail: r?.erro ? { tipo: "erro", texto: r.erro } : { tipo: "ok", texto: r?.ok ?? "Pedido enviado." } }));
    });
  }

  function tecla(e: KeyboardEvent) {
    const itens = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    const alvo: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: itens.length - 1 };
    if (e.key in alvo) {
      e.preventDefault();
      itens[(alvo[e.key] + itens.length) % itens.length]?.focus();
    } else if (e.key === "Tab") menu.current?.hidePopover();
  }

  const item =
    "pn-opcao flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-texto outline-none [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-suave";
  const apagar = pedido === "apagar";
  const podeApagar = digitado.trim() === nome;

  return (
    <>
      <button
        ref={botao}
        type="button"
        aria-label={`Ligar, desligar ou apagar ${nome}`}
        aria-haspopup="menu"
        aria-expanded={aberto}
        disabled={enviando}
        aria-busy={enviando || undefined}
        onClick={() => abrir()}
        className="pn-icone pn-apertar grid size-8 place-items-center rounded-lg text-suave hover:bg-white/[0.08] hover:text-texto aria-busy:opacity-100"
      >
        {enviando ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <MoreHorizontal className="size-4" />}
      </button>

      <div
        ref={menu}
        popover="auto"
        role="menu"
        aria-label={`Opções de ${nome}`}
        onKeyDown={tecla}
        className="pn-flutuante pn-menu painel w-56 rounded-xl border border-borda bg-[#15151c] p-1 text-texto shadow-2xl shadow-black/60"
      >
        <p className="truncate px-2.5 pt-1.5 pb-2 text-xs font-medium text-suave">{nome}</p>
        {rodando ? (
          <>
            <button type="button" role="menuitem" className={item} style={{ "--i": 0 } as CSSProperties} onClick={() => escolher("reiniciar")}>
              <RotateCw /> Reiniciar
            </button>
            <button type="button" role="menuitem" className={item} style={{ "--i": 1 } as CSSProperties} onClick={() => escolher("desligar")}>
              <Power /> Desligar (deixar parado)
            </button>
          </>
        ) : (
          <button type="button" role="menuitem" className={item} style={{ "--i": 0 } as CSSProperties} onClick={() => escolher("ligar")}>
            <Play /> Ligar
          </button>
        )}
        <div className="my-1 h-px bg-borda" role="separator" />
        <button
          type="button"
          role="menuitem"
          className={`${item} text-rose-300 [&>svg]:text-rose-300`}
          style={{ "--i": 2 } as CSSProperties}
          onClick={() => escolher("apagar")}
        >
          <Trash2 /> Apagar da VPS…
        </button>
      </div>

      {pedido &&
        createPortal(
          <dialog
            ref={janela}
            onClose={() => setTimeout(() => setPedido(null), 160)}
            onClick={(e) => e.target === janela.current && fecharJanela()}
            className="pn-janela painel m-auto w-[min(92vw,420px)] rounded-2xl border border-borda bg-superficie p-0 text-texto shadow-2xl"
          >
            <form
              method="dialog"
              className="p-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!apagar || podeApagar) confirmar();
              }}
            >
              {apagar ? (
                <>
                  <p className="font-display font-semibold">Apagar {nome} da VPS?</p>
                  <p className="mt-2 text-sm leading-relaxed text-suave">
                    O Coolify para o app e apaga ele, com a configuração e os arquivos guardados nele. Não dá para desfazer. O código no
                    GitHub e os bancos de fora (Neon, Supabase) não são tocados.
                  </p>
                  <label className="mt-4 block">
                    <span className="mb-1 block text-xs font-medium text-suave">
                      Para confirmar, escreva <span className="font-mono text-texto">{nome}</span>
                    </span>
                    <input
                      autoFocus
                      value={digitado}
                      onChange={(e) => setDigitado(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full rounded-xl border border-borda bg-white/[0.03] px-3 py-2 font-mono text-sm text-texto outline-none focus:border-rose-400/60"
                    />
                  </label>
                </>
              ) : (
                <p className="text-sm leading-relaxed text-texto">{PERGUNTA[pedido](nome)}</p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus={!apagar}
                  onClick={fecharJanela}
                  className="pn-apertar rounded-xl border border-borda bg-white/[0.03] px-3 py-2 text-sm font-medium text-texto hover:bg-white/[0.07]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={apagar && !podeApagar}
                  className={`pn-apertar rounded-xl px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 ${
                    pedido === "ligar" || pedido === "reiniciar" ? "bg-[#338ced] hover:bg-[#338ced]/90" : "bg-rose-500/90 hover:bg-rose-500"
                  }`}
                >
                  {BOTAO[pedido]}
                </button>
              </div>
            </form>
          </dialog>,
          document.body,
        )}
    </>
  );
}

/**
 * O aviso do resultado (receita do toast). Fica um só na página, fora das
 * linhas, e depois do pedido busca a situação nova no servidor.
 */
export function AvisoControle() {
  const router = useRouter();
  const [aviso, setAviso] = useState<(Aviso & { id: number; saindo?: boolean }) | null>(null);

  useEffect(() => {
    let id = 0;
    let recarregar: ReturnType<typeof setTimeout> | undefined;
    const chegou = (e: Event) => {
      const d = (e as CustomEvent<Aviso>).detail;
      setAviso({ ...d, id: ++id });
      // O Coolify leva uns segundos: a tela pega a situação nova depois.
      clearTimeout(recarregar);
      if (d.tipo === "ok") recarregar = setTimeout(() => router.refresh(), 4000);
    };
    addEventListener(EVENTO, chegou);
    return () => {
      removeEventListener(EVENTO, chegou);
      clearTimeout(recarregar);
    };
  }, [router]);

  // Sai animando e só depois some da página.
  const sumir = useCallback(() => {
    setAviso((a) => (a ? { ...a, saindo: true } : a));
    setTimeout(() => setAviso((a) => (a?.saindo ? null : a)), 160);
  }, []);
  // "Pedido enviado" some sozinho; o erro fica até fechar.
  useEffect(() => {
    if (aviso?.tipo !== "ok" || aviso.saindo) return;
    const t = setTimeout(sumir, 6000);
    return () => clearTimeout(t);
  }, [aviso, sumir]);

  if (!aviso) return null;
  return createPortal(
    <div
      key={aviso.id}
      role={aviso.tipo === "erro" ? "alert" : "status"}
      data-saindo={aviso.saindo || undefined}
      className={`pn-toast painel fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border bg-[#15151c] px-4 py-3 text-sm shadow-2xl shadow-black/60 ${
        aviso.tipo === "erro" ? "border-rose-400/30 text-rose-200" : "border-emerald-400/30 text-emerald-200"
      }`}
    >
      <span className="flex-1">{aviso.texto}</span>
      <button type="button" onClick={sumir} className="pn-apertar -mr-1 rounded-lg px-1.5 text-suave hover:text-texto" aria-label="Fechar aviso">
        <X className="size-4" />
      </button>
    </div>,
    document.body,
  );
}
