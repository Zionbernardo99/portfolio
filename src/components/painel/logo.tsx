import Image from "next/image";
import { iconeMarca } from "@/lib/icones";
import type { Provedor } from "@/painel/dados";
import { CORES_PARADO } from "./parado";

/** Ícones das marcas no simpleicons.org. */
const marcaDoServico: Record<Provedor, string> = {
  github: "github",
  vercel: "vercel",
  netlify: "netlify",
  cloudflare: "cloudflare",
  supabase: "supabase",
  neon: "neon",
};

export const nomeDoServico: Record<Provedor, string> = {
  github: "GitHub",
  vercel: "Vercel",
  netlify: "Netlify",
  cloudflare: "Cloudflare",
  supabase: "Supabase",
  neon: "Neon",
};

function Marca({ slug, tamanho, titulo }: { slug: string; tamanho: number; titulo: string }) {
  const icone = iconeMarca(slug);
  if (!icone) return null;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[28%] border border-borda bg-white/[0.04]"
      style={{ width: tamanho, height: tamanho }}
      title={titulo}
    >
      <svg viewBox="0 0 24 24" width={tamanho * 0.56} height={tamanho * 0.56} fill={icone.cor} aria-hidden>
        <path d={icone.path} />
      </svg>
      <span className="sr-only">{titulo}</span>
    </span>
  );
}

export function LogoServico({ provedor, tamanho = 28 }: { provedor: Provedor; tamanho?: number }) {
  return <Marca slug={marcaDoServico[provedor]} tamanho={tamanho} titulo={nomeDoServico[provedor]} />;
}

const cores = ["#8b5cf6", "#22d3ee", "#f472b6", "#34d399", "#f59e0b", "#60a5fa", "#fb7185"];

/** A cor das iniciais do projeto, usada quando ele não tem cor própria. */
export const corDoNome = (nome: string) => cores[[...nome].reduce((a, c) => a + c.charCodeAt(0), 0) % cores.length];


/** As cores de um projeto na tela: as dele, as das iniciais, ou cinza se estiver parado. */
export function coresDoProjeto(p: { nome: string; situacao: string; cores?: string[] | null }) {
  if (p.situacao === "pausado") return CORES_PARADO;
  return p.cores?.length ? p.cores : [corDoNome(p.nome)];
}

/** Logo do projeto: imagem, ícone do simpleicons ("si:discord") ou as iniciais. */
export function LogoProjeto({ logo, nome, tamanho = 40 }: { logo?: string | null; nome: string; tamanho?: number }) {
  if (logo?.startsWith("si:")) {
    const m = <Marca slug={logo.slice(3)} tamanho={tamanho} titulo={nome} />;
    if (iconeMarca(logo.slice(3))) return m;
  } else if (logo?.startsWith("/")) {
    // Logo do próprio site: o Next entrega já no tamanho exibido (bem mais leve que o arquivo original).
    return (
      <Image
        src={logo}
        alt={`Logo ${nome}`}
        width={tamanho}
        height={tamanho}
        className="shrink-0 rounded-[28%] border border-borda bg-white/[0.04] object-cover"
        style={{ width: tamanho, height: tamanho }}
      />
    );
  } else if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt={`Logo ${nome}`}
        width={tamanho}
        height={tamanho}
        loading="lazy"
        className="shrink-0 rounded-[28%] border border-borda bg-white/[0.04] object-cover"
        style={{ width: tamanho, height: tamanho }}
      />
    );
  }
  const iniciais =
    nome
      .split(/\s+/)
      .filter((p) => /[\p{L}\p{N}]/u.test(p))
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "?";
  const cor = corDoNome(nome);
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[28%] font-display font-semibold text-white"
      style={{
        width: tamanho,
        height: tamanho,
        fontSize: tamanho * 0.36,
        background: `linear-gradient(135deg, ${cor}, ${cor}55)`,
      }}
      aria-label={nome}
    >
      {iniciais}
    </span>
  );
}
