import type { Provedor } from "@/painel/dados";
import { LogoServico, nomeDoServico } from "./logo";
import { ExternalLink } from "lucide-react";
import { botaoPequeno, Cartao } from "./ui";

const variavel: Record<Provedor, string> = {
  github: "PAINEL_GITHUB_TOKEN",
  vercel: "PAINEL_VERCEL_TOKEN",
  netlify: "PAINEL_NETLIFY_TOKEN",
  cloudflare: "PAINEL_CLOUDFLARE_TOKEN",
  supabase: "PAINEL_SUPABASE_TOKEN",
  neon: "PAINEL_NEON_TOKEN",
};

const onde: Record<Provedor, { url: string; como: string }> = {
  github: {
    url: "https://github.com/settings/personal-access-tokens/new",
    como: "Fine-grained token, Repository access: All repositories, permissão Metadata: Read-only",
  },
  vercel: { url: "https://vercel.com/account/settings/tokens", como: "Scope: o time Lifelyst, sem data de expirar" },
  netlify: { url: "https://app.netlify.com/user/applications#personal-access-tokens", como: "New access token" },
  cloudflare: {
    url: "https://dash.cloudflare.com/profile/api-tokens",
    como: "Custom token só de leitura: Account Settings, Cloudflare Pages, Workers Scripts e Zone",
  },
  supabase: { url: "https://supabase.com/dashboard/account/tokens", como: "Generate new token" },
  neon: { url: "https://console.neon.tech/app/settings/api-keys", como: "Create new API key" },
};

export function AvisoChave({ provedor, erro }: { provedor: Provedor; erro?: string }) {
  const o = onde[provedor];
  return (
    <Cartao className="flex gap-4 border-dashed">
      <LogoServico provedor={provedor} tamanho={36} />
      <div className="min-w-0 text-sm">
        {erro ? (
          <p className="text-rose-300">
            {nomeDoServico[provedor]}: {erro}.
          </p>
        ) : (
          <p className="text-texto">Falta a chave do {nomeDoServico[provedor]}.</p>
        )}
        <p className="mt-1 text-suave">
          {o.como}. Depois salve na Vercel como <span className="font-mono text-xs text-texto">{variavel[provedor]}</span>.
        </p>
        <a href={o.url} target="_blank" rel="noopener noreferrer" className={`${botaoPequeno} mt-3`}>
          Criar a chave <ExternalLink className="size-3" />
        </a>
      </div>
    </Cartao>
  );
}
