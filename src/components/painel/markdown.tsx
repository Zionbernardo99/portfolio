import { Fragment, type ReactNode } from "react";

/**
 * Markdown bem simples para os resumos: títulos (#), listas (- ou *),
 * **negrito** e parágrafos. Sem HTML: o texto vira nós do React, então
 * nada do que o Claude escrever é executado.
 */
function inline(texto: string): ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((parte, i) => {
    if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4)
      return (
        <strong key={i} className="font-semibold text-texto">
          {parte.slice(2, -2)}
        </strong>
      );
    if (parte.startsWith("`") && parte.endsWith("`") && parte.length > 2)
      return (
        <code key={i} className="rounded bg-white/[0.06] px-1 font-mono text-[0.85em]">
          {parte.slice(1, -1)}
        </code>
      );
    return <Fragment key={i}>{parte}</Fragment>;
  });
}

export function Markdown({ texto }: { texto: string }) {
  const blocos: ReactNode[] = [];
  let lista: string[] = [];
  const fecharLista = () => {
    if (lista.length) {
      blocos.push(
        <ul key={blocos.length} className="my-2 list-disc space-y-1 pl-5 marker:text-apagado">
          {lista.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      );
      lista = [];
    }
  };
  for (const linha of texto.split("\n")) {
    const l = linha.trimEnd();
    const item = l.match(/^\s*[-*]\s+(.*)$/);
    if (item) {
      lista.push(item[1]);
      continue;
    }
    fecharLista();
    const titulo = l.match(/^(#{1,4})\s+(.*)$/);
    if (titulo) {
      blocos.push(
        <p key={blocos.length} className="mt-4 mb-1 font-display font-semibold text-texto first:mt-0">
          {inline(titulo[2])}
        </p>,
      );
    } else if (l.trim()) {
      blocos.push(
        <p key={blocos.length} className="my-2">
          {inline(l)}
        </p>,
      );
    }
  }
  fecharLista();
  return <div className="text-suave">{blocos}</div>;
}
