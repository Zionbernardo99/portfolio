"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { BotaoBusca } from "./busca";

export type ItemMenu = { href: string; texto: string; icone: ReactNode; numero?: number };

const combina = (href: string, caminho: string) =>
  href === "/painel" ? caminho === "/painel" : caminho === href || caminho.startsWith(`${href}/`);

/** Ícone do item: pulsa enquanto a tela dele está chegando. */
function Icone({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={`grid size-5 place-items-center ${pending ? "pn-abrindo" : ""}`}>{children}</span>;
}

function Itens({ itens, aoClicar }: { itens: ItemMenu[]; aoClicar?: () => void }) {
  const caminho = usePathname();
  // Marca o item na hora do clique, sem esperar a tela nova chegar.
  const [destino, setDestino] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState(caminho);
  if (ultimo !== caminho) {
    setUltimo(caminho);
    setDestino(null);
  }
  const ativo = destino ?? itens.find((i) => combina(i.href, caminho))?.href ?? null;

  const lista = useRef<HTMLElement>(null);
  const [pilula, setPilula] = useState<{ y: number; h: number; pronta: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = ativo ? lista.current?.querySelector<HTMLElement>(`[data-href="${ativo}"]`) : null;
    if (!el) {
      setPilula(null);
      return;
    }
    // A primeira posição entra sem deslizar; as seguintes deslizam.
    setPilula((p) => ({ y: el.offsetTop, h: el.offsetHeight, pronta: p !== null }));
  }, [ativo]);

  function clicar(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) setDestino(href);
    aoClicar?.();
  }

  return (
    <nav ref={lista} className="relative flex flex-col gap-0.5">
      <span
        aria-hidden
        className="pn-pilula"
        style={{
          translate: `0 ${pilula?.y ?? 0}px`,
          height: pilula?.h ?? 0,
          opacity: pilula ? 1 : 0,
          transitionDuration: pilula?.pronta ? undefined : "0s",
        }}
      />
      {itens.map((i) => {
        const marcado = i.href === ativo;
        return (
          <Link
            key={i.href}
            href={i.href}
            data-href={i.href}
            onClick={(e) => clicar(e, i.href)}
            aria-current={marcado ? "page" : undefined}
            className={`pn-apertar relative z-10 flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${
              marcado ? "font-medium text-texto" : "text-suave hover:bg-white/[0.04] hover:text-texto"
            }`}
          >
            <Icone>{i.icone}</Icone>
            <span className="flex-1">{i.texto}</span>
            {!!i.numero && (
              <span key={i.numero} className="pn-numero rounded-full bg-violeta/20 px-1.5 py-px font-mono text-[11px] text-violet-200">
                {i.numero}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

const Marca = () => (
  <>
    Painel <span className="bg-gradient-to-r from-violeta to-ciano bg-clip-text text-transparent">do Zion</span>
  </>
);

export function Navegacao({ itens, rodape }: { itens: ItemMenu[]; rodape: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", tecla);
    return () => {
      raiz.style.overflow = antes;
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-borda bg-superficie/60 p-4 lg:flex">
        <Link href="/painel" className="mb-6 px-3 font-display text-lg font-semibold">
          <Marca />
        </Link>
        <BotaoBusca />
        <Itens itens={itens} />
        <div className="mt-auto">{rodape}</div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-borda bg-fundo/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/painel" className="font-display font-semibold">
          <Marca />
        </Link>
        <div className="flex items-center gap-2">
        <BotaoBusca compacto />
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="pn-apertar grid size-9 place-items-center rounded-xl border border-borda active:bg-white/[0.06]"
          aria-label="Abrir menu"
          aria-expanded={aberto}
        >
          <Menu className="size-4" />
        </button>
        </div>
      </header>

      <div
        className="pn-gaveta fixed inset-0 z-40 lg:hidden"
        data-aberta={aberto}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!aberto}
        inert={!aberto}
        style={{ pointerEvents: aberto ? undefined : "none" }}
      >
        <button type="button" tabIndex={-1} className="pn-gaveta-fundo absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={() => setAberto(false)} />
        <div className="pn-gaveta-painel absolute inset-y-2 right-2 flex w-72 max-w-[85vw] flex-col rounded-2xl border border-borda bg-superficie p-4 shadow-2xl">
          <button
            ref={fechar}
            type="button"
            onClick={() => setAberto(false)}
            className="pn-apertar mb-4 ml-auto grid size-9 place-items-center rounded-xl border border-borda active:bg-white/[0.06]"
            aria-label="Fechar menu"
          >
            <X className="size-4" />
          </button>
          <Itens itens={itens} aoClicar={() => setAberto(false)} />
          <div className="mt-auto">{rodape}</div>
        </div>
      </div>
    </>
  );
}
