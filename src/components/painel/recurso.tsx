import Link from "next/link";
import { Unlink } from "lucide-react";
import { desvincular, vincular } from "@/app/painel/acoes";
import { Confirmar, SelectAuto } from "./cliente";
import { LogoProjeto } from "./logo";
import { botaoPequeno, campoBase } from "./ui";
import type { Provedor } from "@/painel/dados";

export type ProjetoCurto = { slug: string; nome: string; logo: string };
export type Ligacao = { projeto: ProjetoCurto; direto: boolean } | null;

/** Mostra a qual projeto o recurso pertence, ou um seletor para ligar. */
export function ProjetoDoRecurso({
  ligacao,
  provedor,
  recurso,
  nome,
  projetos,
}: {
  ligacao: Ligacao;
  provedor: Provedor;
  recurso: string;
  nome: string;
  projetos: ProjetoCurto[];
}) {
  if (ligacao) {
    return (
      <span className="flex items-center gap-2">
        <Link href={`/painel/projetos/${ligacao.projeto.slug}`} className="flex min-w-0 items-center gap-2 text-sm text-texto hover:text-white">
          <LogoProjeto logo={ligacao.projeto.logo} nome={ligacao.projeto.nome} tamanho={22} />
          <span className="truncate">{ligacao.projeto.nome}</span>
        </Link>
        {ligacao.direto ? (
          <form action={desvincular}>
            <input type="hidden" name="provedor" value={provedor} />
            <input type="hidden" name="recurso" value={recurso} />
            <Confirmar pergunta={`Desligar ${nome} de ${ligacao.projeto.nome}?`} className={botaoPequeno}>
              <Unlink className="size-3" />
              <span className="sr-only">Desligar</span>
            </Confirmar>
          </form>
        ) : (
          <span className="text-[11px] text-apagado" title="Ligado pelo repositório do GitHub">
            pelo repositório
          </span>
        )}
      </span>
    );
  }
  return (
    <form action={vincular}>
      <input type="hidden" name="provedor" value={provedor} />
      <input type="hidden" name="recurso" value={recurso} />
      <input type="hidden" name="nome" value={nome} />
      <SelectAuto name="projeto" defaultValue="" className={`${campoBase} w-full max-w-56 py-1 text-xs`} aria-label={`Ligar ${nome} a um projeto`}>
        <option value="" disabled>
          Ligar a um projeto…
        </option>
        {projetos.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.nome}
          </option>
        ))}
      </SelectAuto>
    </form>
  );
}
