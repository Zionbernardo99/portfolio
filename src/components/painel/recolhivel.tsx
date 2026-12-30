import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Caixa da página do projeto que abre e fecha clicando no título. O botão de
 * ação (ex.: "Nova tarefa") fica fora do título, para não abrir e fechar junto.
 */
export function Recolhivel({
  titulo,
  extra,
  lado,
  acao,
  aberta = true,
  id,
  className = "",
  children,
}: {
  titulo: ReactNode;
  /** Texto apagado logo depois do título. */
  extra?: ReactNode;
  /** Fica na ponta direita do título e continua à vista com a caixa fechada. */
  lado?: ReactNode;
  acao?: ReactNode;
  aberta?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`relative scroll-mt-6 rounded-2xl border border-borda bg-superficie/80 ${className}`}>
      <details className="pn-sanfona pn-recolhivel" open={aberta}>
        <summary
          className={`flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 [&::-webkit-details-marker]:hidden ${acao ? "pr-36 sm:pr-40" : ""}`}
        >
          <ChevronDown aria-hidden className="pn-seta-sanfona size-4 shrink-0 text-suave" />
          <span className="font-display font-semibold text-texto">{titulo}</span>
          {extra && <span className="text-sm text-suave">{extra}</span>}
          {lado && <span className="ml-auto">{lado}</span>}
        </summary>
        <div className="px-5 pb-5">{children}</div>
      </details>
      {acao && <div className="absolute top-3 right-4">{acao}</div>}
    </section>
  );
}
