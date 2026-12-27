"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Check, ExternalLink, FolderOpen, MoreHorizontal, Pencil } from "lucide-react";
import { mudarSituacaoProjeto } from "@/app/painel/acoes";
import { CORES_PARADO } from "./parado";

type Situacao = { valor: string; rotulo: string };

/** Logo do GitHub (simpleicons.org); o lucide não tem mais as marcas. */
const Github = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

/**
 * Cartão do projeto com o brilho nas cores da marca seguindo o mouse e um
 * menu no botão direito (ou no "…") para abrir, mudar a situação e editar.
 */
export function CartaoVivo({
  slug,
  nome,
  situacao,
  situacoes,
  siteUrl,
  github,
  cores,
  children,
}: {
  slug: string;
  nome: string;
  situacao: string;
  situacoes: Situacao[];
  siteUrl: string;
  github: string | null;
  cores: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const raiz = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const reticencias = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState(situacao);
  const [mudando, iniciar] = useTransition();
  const [erro, setErro] = useState("");

  // Quando a tela volta do servidor com a situação nova, acompanha.
  const [vista, setVista] = useState(situacao);
  if (vista !== situacao) {
    setVista(situacao);
    setAtual(situacao);
  }

  const paleta = atual === "pausado" ? CORES_PARADO : cores;
  const c1 = paleta[0];
  const c2 = paleta[1] ?? paleta[0];
  const c3 = paleta[2] ?? c2;

  useEffect(() => {
    const m = menu.current;
    if (!m) return;
    const mudou = (e: Event) => {
      const novo = (e as ToggleEvent).newState === "open";
      setAberto(novo);
      if (!novo && m.contains(document.activeElement)) reticencias.current?.focus();
    };
    m.addEventListener("toggle", mudou);
    return () => m.removeEventListener("toggle", mudou);
  }, []);

  function abrirEm(x: number, y: number, origem: "mouse" | "botao") {
    const m = menu.current;
    if (!m) return;
    if (!m.matches(":popover-open")) m.showPopover();
    const larg = m.offsetWidth;
    const alt = m.offsetHeight;
    const left = Math.min(Math.max(8, origem === "botao" ? x - larg : x), innerWidth - larg - 8);
    const embaixo = y + alt <= innerHeight - 8;
    m.style.left = `${left}px`;
    m.style.top = `${embaixo ? y : Math.max(8, y - alt)}px`;
    m.style.transformOrigin = `${origem === "botao" ? "right" : "left"} ${embaixo ? "top" : "bottom"}`;
    requestAnimationFrame(() => m.querySelector<HTMLElement>("[role^=menuitem]")?.focus());
  }
  const fechar = () => menu.current?.hidePopover();

  function botaoDireito(e: MouseEvent) {
    e.preventDefault();
    abrirEm(e.clientX, e.clientY, "mouse");
  }

  function mover(e: React.PointerEvent) {
    const r = raiz.current?.getBoundingClientRect();
    if (!r) return;
    raiz.current!.style.setProperty("--pn-x", `${e.clientX - r.left}px`);
    raiz.current!.style.setProperty("--pn-y", `${e.clientY - r.top}px`);
  }

  function teclaNoMenu(e: KeyboardEvent) {
    const itens = [...(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    const ir = (n: number) => itens[(n + itens.length) % itens.length]?.focus();
    const alvo: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: itens.length - 1 };
    if (e.key in alvo) {
      e.preventDefault();
      ir(alvo[e.key]);
    } else if (e.key === "Tab") fechar();
  }

  function mudar(valor: string) {
    if (valor === atual) return fechar();
    setAtual(valor);
    setErro("");
    fechar();
    iniciar(async () => {
      const r = await mudarSituacaoProjeto(slug, valor);
      if (r?.erro) {
        setAtual(situacao);
        setErro(r.erro);
      }
    });
  }

  const item =
    "pn-opcao flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-texto outline-none [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-suave";

  return (
    <div
      ref={raiz}
      onContextMenu={botaoDireito}
      onPointerMove={mover}
      data-mudando={mudando || undefined}
      data-situacao={atual}
      style={{ "--pn-c1": c1, "--pn-c2": c2, "--pn-c3": c3 } as CSSProperties}
      className="pn-vivo relative h-full"
    >
      {children}
      <button
        ref={reticencias}
        type="button"
        aria-label={`Opções de ${nome}`}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          abrirEm(r.right, r.bottom + 6, "botao");
        }}
        className="pn-icone pn-reticencias absolute top-4 right-3 grid size-8 place-items-center rounded-lg text-suave hover:bg-white/[0.08] hover:text-texto"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {erro && (
        <p role="alert" className="pn-aviso pn-aviso-erro absolute inset-x-4 bottom-2 text-xs text-rose-300">
          {erro}
        </p>
      )}

      <div
        ref={menu}
        popover="auto"
        role="menu"
        aria-label={`Opções de ${nome}`}
        onKeyDown={teclaNoMenu}
        className="pn-flutuante pn-menu painel w-60 rounded-xl border border-borda bg-[#15151c] p-1 text-texto shadow-2xl shadow-black/60"
      >
        <p className="flex items-center gap-2 truncate px-2.5 pt-1.5 pb-2 text-xs font-medium text-suave">
          <span aria-hidden className="pn-bolinha size-2 shrink-0 rounded-full" />
          {nome}
        </p>
        <button type="button" role="menuitem" className={item} style={{ "--i": 0 } as CSSProperties} onClick={() => {
            fechar();
            router.push(`/painel/projetos/${slug}`);
          }}>
          <FolderOpen /> Abrir projeto
        </button>
        <button type="button" role="menuitem" className={item} style={{ "--i": 1 } as CSSProperties} onClick={() => {
            fechar();
            router.push(`/painel/projetos/${slug}?editar=1`);
          }}>
          <Pencil /> Editar projeto
        </button>
        {siteUrl && (
          <a role="menuitem" href={siteUrl} target="_blank" rel="noopener noreferrer" className={item} style={{ "--i": 2 } as CSSProperties} onClick={fechar}>
            <ExternalLink /> Abrir o site
          </a>
        )}
        {github && (
          <a role="menuitem" href={`https://github.com/${github}`} target="_blank" rel="noopener noreferrer" className={item} style={{ "--i": 3 } as CSSProperties} onClick={fechar}>
            <Github /> Abrir no GitHub
          </a>
        )}
        <div className="my-1 h-px bg-borda" role="separator" />
        <p className="px-2.5 pt-1 pb-1 text-[11px] font-medium text-apagado" id={`sit-${slug}`}>
          Situação
        </p>
        <div role="group" aria-labelledby={`sit-${slug}`}>
          {situacoes.map((s, i) => (
            <button
              key={s.valor}
              type="button"
              role="menuitemradio"
              aria-checked={s.valor === atual}
              className={`${item} aria-checked:bg-white/[0.06]`}
              style={{ "--i": i + 4 } as CSSProperties}
              onClick={() => mudar(s.valor)}
            >
              <span aria-hidden className={`pn-situacao-ponto size-2 shrink-0 rounded-full`} data-situacao={s.valor} />
              <span className="flex-1">{s.rotulo}</span>
              {s.valor === atual && <Check className="text-violet-300!" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
