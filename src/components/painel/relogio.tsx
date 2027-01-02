"use client";

import { useEffect, useState } from "react";

const dois = (n: number) => String(n).padStart(2, "0");

/** Tempo desde o início, andando a cada segundo (1:05:09). */
export function Relogio({ inicio, className = "" }: { inicio: string; className?: string }) {
  const comeco = new Date(inicio).getTime();
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    const passo = () => setAgora(Date.now());
    passo();
    const t = setInterval(passo, 1000);
    return () => clearInterval(t);
  }, []);
  // Antes de montar no navegador, mostra sem os segundos para não piscar diferente.
  const seg = Math.max(0, Math.floor(((agora ?? comeco) - comeco) / 1000));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return (
    <span className={`font-mono tabular-nums ${className}`} suppressHydrationWarning>
      {h}:{dois(m)}:{dois(s)}
    </span>
  );
}
