"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { CircleCheck, CornerDownLeft, FolderKanban, Lightbulb, Search, X } from "lucide-react";
import { indiceBusca } from "@/app/painel/acoes";
import type { ItemBusca } from "@/painel/dados";

const EVENTO = "pn-buscar";

/** Abre a busca de qualquer lugar (botão do menu, atalho). */
export const abrirBusca = () => window.dispatchEvent(new Event(EVENTO));

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

type Achado = ItemBusca & { nota: number };

const GRUPOS: { tipo: ItemBusca["tipo"]; titulo: string; max: number }[] = [
  { tipo: "projeto", titulo: "Projetos", max: 6 },
  { tipo: "tarefa", titulo: "Tarefas", max: 8 },
  { tipo: "ideia", titulo: "Ideias", max: 5 },
];

/** Nota do item para a busca: maior é melhor. Zero = não combina. */
function nota(item: ItemBusca, termos: string[]) {
  const titulo = normal(item.titulo);
  const tudo = `${titulo} ${normal(item.sub)} ${item.numero !== null ? `#${item.numero} ${item.numero}` : ""}`;
  let n = 0;
  for (const t of termos) {
    if (!tudo.includes(t)) return 0;
    if (titulo.startsWith(t)) n += 6;
    else if (new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(titulo)) n += 4;
    else if (titulo.includes(t)) n += 2;
    else n += 1;
  }
  return n + (item.aberta ? 1.5 : 0);
}

/** Pinta de leve as partes do título que combinam com o que foi digitado. */
function Marcado({ texto, termos }: { texto: string; termos: string[] }) {
  if (!termos.length) return <>{texto}</>;
  const base = normal(texto);
  const marcas = new Array<boolean>(texto.length).fill(false);
  for (const t of termos) {
    let i = base.indexOf(t);
    while (i !== -1) {
      for (let k = i; k < i + t.length; k++) marcas[k] = true;
      i = base.indexOf(t, i + t.length);
    }
  }
  const partes: ReactNode[] = [];
  let i = 0;
  while (i < texto.length) {
    let j = i;
    while (j < texto.length && marcas[j] === marcas[i]) j++;
    const pedaco = texto.slice(i, j);
    partes.push(marcas[i] ? <mark key={i} className="rounded-[3px] bg-violeta/25 text-texto">{pedaco}</mark> : pedaco);
    i = j;
  }
  return <>{partes}</>;
}

function IconeTipo({ tipo, aberta }: { tipo: ItemBusca["tipo"]; aberta: boolean }) {
  const c = "size-4";
  if (tipo === "projeto") return <FolderKanban className={c} />;
  if (tipo === "ideia") return <Lightbulb className={c} />;
  return aberta ? <span className="block size-3.5 rounded-full border-[1.5px] border-current" /> : <CircleCheck className={c} />;
}

/**
 * Espera a tela nova chegar, abre a caixa recolhida onde o item está,
 * rola até ele e pisca uma vez para achar fácil.
 */
function mostrar(href: string) {
  const [caminho, id] = href.split("#");
  const rota = caminho.split("?")[0];
  const fim = Date.now() + 8000;
  const tentar = () => {
    // Só procura depois que a tela nova chegou (a tela de antes pode ter o mesmo item).
    const el = location.pathname === rota ? document.getElementById(id) : null;
    if (!el) {
      if (Date.now() < fim) setTimeout(tentar, 120);
      return;
    }
    for (let d = el.parentElement?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => el.scrollIntoView({ block: "center", behavior: calmo ? "auto" : "smooth" }));
    el.removeAttribute("data-achado");
    void el.offsetWidth;
    el.setAttribute("data-achado", "");
    setTimeout(() => el.removeAttribute("data-achado"), 1800);
  };
  setTimeout(tentar, 60);
}

/** Botão que abre a busca (menu lateral e topo do celular). */
export function BotaoBusca({ compacto = false }: { compacto?: boolean }) {
  if (compacto)
    return (
      <button
        type="button"
        onClick={abrirBusca}
        className="pn-apertar grid size-9 place-items-center rounded-xl border border-borda text-suave active:bg-white/[0.06]"
        aria-label="Buscar"
      >
        <Search className="size-4" />
      </button>
    );
  return (
    <button
      type="button"
      onClick={abrirBusca}
      className="pn-apertar mb-4 flex w-full items-center gap-2.5 rounded-xl border border-borda bg-white/[0.02] px-3 py-2 text-sm text-apagado hover:border-white/15 hover:text-suave"
    >
      <Search className="size-4" />
      <span className="flex-1 text-left">Buscar</span>
      <kbd className="rounded-md border border-borda px-1.5 py-px font-mono text-[10px] text-apagado">Ctrl K</kbd>
    </button>
  );
}

/** Janela da busca. Fica uma só na tela, aberta por Ctrl + K, "/" ou pelo botão. */
export function Busca({ logos }: { logos: Record<string, ReactNode> }) {
  const router = useRouter();
  const janela = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState<ItemBusca[] | null>(null);
  const [erro, setErro] = useState(false);
  const [texto, setTexto] = useState("");
  const [ativo, setAtivo] = useState(0);
  const [, carregar] = useTransition();

  const buscarIndice = useCallback(() => {
    carregar(async () => {
      try {
        setIndice(await indiceBusca());
        setErro(false);
      } catch {
        setErro(true);
      }
    });
  }, []);

  const abrir = useCallback(() => {
    const j = janela.current;
    if (!j || j.open) return;
    setTexto("");
    setAtivo(0);
    j.showModal();
    campo.current?.focus();
    // Sempre lê de novo ao abrir: o que mudou desde a última vez já aparece.
    buscarIndice();
  }, [buscarIndice]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "k") {
        e.preventDefault();
        if (janela.current?.open) janela.current.close();
        else abrir();
        return;
      }
      const alvo = e.target as HTMLElement | null;
      const digitando = alvo?.closest("input, textarea, select, [contenteditable=true]");
      if (e.key === "/" && !digitando && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        abrir();
      }
    };
    window.addEventListener("keydown", tecla);
    window.addEventListener(EVENTO, abrir);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener(EVENTO, abrir);
    };
  }, [abrir]);

  const termos = useMemo(() => normal(texto).split(/\s+/).filter(Boolean), [texto]);

  const grupos = useMemo(() => {
    if (!indice) return [];
    return GRUPOS.map((g) => {
      const doTipo = indice.filter((i) => i.tipo === g.tipo);
      let itens: Achado[];
      if (termos.length) {
        itens = doTipo
          .map((i) => ({ ...i, nota: nota(i, termos) }))
          .filter((i) => i.nota > 0)
          .sort((a, b) => b.nota - a.nota);
      } else {
        // Sem nada digitado: os projetos e as tarefas abertas mais recentes.
        itens = g.tipo === "ideia" ? [] : doTipo.filter((i) => i.aberta).map((i) => ({ ...i, nota: 0 }));
      }
      return { ...g, total: itens.length, itens: itens.slice(0, termos.length ? g.max : 5) };
    }).filter((g) => g.itens.length > 0);
  }, [indice, termos]);

  const planos = useMemo(() => grupos.flatMap((g) => g.itens), [grupos]);
  // Onde cada grupo começa na lista toda (para as setas andarem entre grupos).
  const inicios = useMemo(() => grupos.map((_, k) => grupos.slice(0, k).reduce((t, g) => t + g.itens.length, 0)), [grupos]);
  const posicao = Math.min(ativo, Math.max(planos.length - 1, 0));

  // Mantém o item marcado à vista quando anda com as setas.
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-i="${posicao}"]`)?.scrollIntoView({ block: "nearest" });
  }, [posicao]);

  function ir(item: ItemBusca) {
    janela.current?.close();
    router.push(item.href);
    if (item.href.includes("#")) mostrar(item.href);
  }

  function teclas(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!planos.length) return;
      const passo = e.key === "ArrowDown" ? 1 : -1;
      setAtivo((posicao + passo + planos.length) % planos.length);
    } else if (e.key === "Enter" && planos[posicao]) {
      e.preventDefault();
      ir(planos[posicao]);
    }
  }

  return (
    <dialog
      ref={janela}
      aria-label="Buscar"
      className="pn-janela painel mx-auto mt-[10dvh] mb-auto w-[min(94vw,640px)] overflow-hidden rounded-2xl border border-borda bg-superficie p-0 text-texto shadow-2xl"
      onClick={(e) => e.target === janela.current && janela.current?.close()}
    >
      <div className="flex items-center gap-3 border-b border-borda px-4">
        <Search className="size-4 shrink-0 text-apagado" aria-hidden />
        <input
          ref={campo}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAtivo(0);
          }}
          onKeyDown={teclas}
          placeholder="Projeto, tarefa, ideia ou #número"
          className="min-w-0 flex-1 bg-transparent py-4 text-[15px] text-texto outline-none placeholder:text-apagado"
          role="combobox"
          aria-expanded
          aria-controls="pn-busca-lista"
          aria-activedescendant={planos.length ? `pn-busca-${posicao}` : undefined}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={() => janela.current?.close()}
          aria-label="Fechar"
          className="pn-icone -mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-suave hover:bg-white/[0.07] hover:text-texto"
        >
          <X className="size-4" />
        </button>
      </div>

      <div ref={lista} id="pn-busca-lista" role="listbox" aria-label="Resultados" className="max-h-[min(60dvh,520px)] overflow-y-auto overscroll-contain p-2">
        {!indice && !erro && (
          <div className="pn-esqueleto space-y-2 p-2" aria-hidden>
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="pn-osso h-11" />
            ))}
          </div>
        )}
        {erro && !indice && <p className="px-3 py-6 text-center text-sm text-suave">Não deu para carregar a busca. Feche e abra de novo.</p>}
        {indice && !planos.length && (
          <p className="px-3 py-8 text-center text-sm text-suave">
            {termos.length ? <>Nada com &quot;{texto.trim()}&quot;.</> : "Digite para buscar."}
          </p>
        )}
        {grupos.map((g, gi) => (
          <div key={g.tipo} role="group" aria-label={g.titulo} className="pn-troca mb-1 last:mb-0">
            <p className="flex items-baseline justify-between px-3 pt-2 pb-1.5 text-xs font-medium text-apagado">
              {termos.length ? g.titulo : g.tipo === "tarefa" ? "Tarefas abertas" : g.titulo}
              {g.total > g.itens.length && <span className="font-normal">mostrando {g.itens.length} de {g.total}</span>}
            </p>
            {g.itens.map((item, k) => {
              const i = inicios[gi] + k;
              const marcado = i === posicao;
              return (
                <button
                  key={`${item.tipo}-${item.href}`}
                  type="button"
                  id={`pn-busca-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={marcado}
                  onClick={() => ir(item)}
                  onMouseMove={() => ativo !== i && setAtivo(i)}
                  className={`pn-busca-item flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${marcado ? "bg-white/[0.07]" : ""}`}
                >
                  <span className="grid size-7 shrink-0 place-items-center text-suave">
                    {item.tipo === "projeto" && item.projeto && logos[item.projeto] ? logos[item.projeto] : <IconeTipo tipo={item.tipo} aberta={item.aberta} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${item.aberta ? "text-texto" : "text-suave"}`}>
                      {item.numero !== null && <span className="mr-1.5 font-mono text-xs text-apagado">#{item.numero}</span>}
                      <Marcado texto={item.titulo} termos={termos} />
                    </span>
                    <span className="flex items-center gap-1.5 truncate text-xs text-apagado">
                      {item.tipo !== "projeto" && item.projeto && logos[item.projeto] && <span className="pn-busca-mini">{logos[item.projeto]}</span>}
                      {item.sub}
                    </span>
                  </span>
                  <CornerDownLeft className={`size-3.5 shrink-0 text-apagado transition-opacity duration-150 ${marcado ? "opacity-100" : "opacity-0"}`} aria-hidden />
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="hidden items-center gap-4 border-t border-borda px-4 py-2.5 text-[11px] text-apagado sm:flex">
        <span>
          <kbd className="font-mono">↑ ↓</kbd> andar
        </span>
        <span>
          <kbd className="font-mono">Enter</kbd> abrir
        </span>
        <span>
          <kbd className="font-mono">Esc</kbd> fechar
        </span>
      </div>
    </dialog>
  );
}
