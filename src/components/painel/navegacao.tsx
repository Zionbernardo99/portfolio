"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

export type ItemMenu = { href: string; texto: string; icone: ReactNode; numero?: number };

function Itens({ itens, aoClicar }: { itens: ItemMenu[]; aoClicar?: () => void }) {
  const caminho = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {itens.map((i) => {
        const ativo = i.href === "/painel" ? caminho === "/painel" : caminho.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            onClick={aoClicar}
            aria-current={ativo ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
              ativo ? "bg-white/[0.07] font-medium text-texto" : "text-suave hover:bg-white/[0.04] hover:text-texto"
            }`}
          >
            <span className="grid size-5 place-items-center">{i.icone}</span>
            <span className="flex-1">{i.texto}</span>
            {!!i.numero && (
              <span className="rounded-full bg-violeta/20 px-1.5 py-px font-mono text-[11px] text-violet-200">{i.numero}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function Navegacao({ itens, rodape }: { itens: ItemMenu[]; rodape: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-borda bg-superficie/60 p-4 lg:flex">
        <Link href="/painel" className="mb-6 px-3 font-display text-lg font-semibold">
          Painel <span className="bg-gradient-to-r from-violeta to-ciano bg-clip-text text-transparent">do Zion</span>
        </Link>
        <Itens itens={itens} />
        <div className="mt-auto">{rodape}</div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-borda bg-fundo/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/painel" className="font-display font-semibold">
          Painel <span className="bg-gradient-to-r from-violeta to-ciano bg-clip-text text-transparent">do Zion</span>
        </Link>
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="grid size-9 place-items-center rounded-xl border border-borda"
          aria-label="Abrir menu"
        >
          <Menu className="size-4" />
        </button>
      </header>

      {aberto && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={() => setAberto(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-borda bg-superficie p-4">
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="mb-4 ml-auto grid size-9 place-items-center rounded-xl border border-borda"
              aria-label="Fechar menu"
            >
              <X className="size-4" />
            </button>
            <Itens itens={itens} aoClicar={() => setAberto(false)} />
            <div className="mt-auto">{rodape}</div>
          </div>
        </div>
      )}
    </>
  );
}
