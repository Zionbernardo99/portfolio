import type { Provedor } from "@/painel/dados";
import { LogoServico, nomeDoServico } from "./logo";
import { Cartao } from "./ui";

const variavel: Record<Provedor, string> = {
  github: "PAINEL_GITHUB_TOKEN",
  vercel: "PAINEL_VERCEL_TOKEN",
  netlify: "PAINEL_NETLIFY_TOKEN",
  cloudflare: "PAINEL_CLOUDFLARE_TOKEN",
  supabase: "PAINEL_SUPABASE_TOKEN",
  neon: "PAINEL_NEON_TOKEN",
};

const onde: Record<Provedor, string> = {
  github: "github.com/settings/personal-access-tokens: token fine-grained, todos os repositórios, permissão Metadata (leitura)",
  vercel: "vercel.com/account/settings/tokens",
  netlify: "app.netlify.com/user/applications: Personal access tokens",
  cloudflare: "dash.cloudflare.com/profile/api-tokens: leitura de Account Settings, Cloudflare Pages, Workers Scripts e Zone",
  supabase: "supabase.com/dashboard/account/tokens",
  neon: "console.neon.tech/app/settings/api-keys",
};

export function AvisoChave({ provedor, erro }: { provedor: Provedor; erro?: string }) {
  return (
    <Cartao className="flex gap-4 border-dashed">
      <LogoServico provedor={provedor} tamanho={36} />
      <div className="text-sm">
        {erro ? (
          <p className="text-rose-300">
            {nomeDoServico[provedor]}: {erro}.
          </p>
        ) : (
          <p className="text-texto">Falta a chave do {nomeDoServico[provedor]}.</p>
        )}
        <p className="mt-1 text-suave">
          Crie em <span className="text-texto">{onde[provedor]}</span> e salve na Vercel como{" "}
          <span className="font-mono text-xs text-texto">{variavel[provedor]}</span>.
        </p>
      </div>
    </Cartao>
  );
}
