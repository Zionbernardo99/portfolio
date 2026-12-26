import { redirect } from "next/navigation";
import { LogoServico } from "@/components/painel/logo";
import { config } from "@/painel/config";
import { caminhoSeguro, lerSessao } from "@/painel/sessao";

const erros: Record<string, string> = {
  config: "O login ainda não foi configurado na Vercel.",
  estado: "O login expirou ou veio de outro lugar. Tente de novo.",
  github: "O GitHub não respondeu como esperado. Tente de novo.",
  conta: "Essa conta do GitHub não tem acesso a este painel.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const volta = caminhoSeguro(p.volta);
  if (await lerSessao()) redirect(volta);

  const faltando = [
    !config.bancoUrl && "DATABASE_URL",
    !config.githubClientId && "GITHUB_CLIENT_ID",
    !config.githubClientSecret && "GITHUB_CLIENT_SECRET",
  ].filter(Boolean);

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-3xl border border-borda bg-superficie/80 p-8 text-center">
        <h1 className="font-display text-2xl font-semibold">
          Painel <span className="bg-gradient-to-r from-violeta to-ciano bg-clip-text text-transparent">do Zion</span>
        </h1>
        <p className="mt-2 text-sm text-suave">Área privada. Só a conta do Zion no GitHub entra.</p>

        {p.erro && erros[p.erro] && (
          <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 px-3 py-2 text-sm text-rose-300">
            {erros[p.erro]}
          </p>
        )}
        {p.saiu && <p className="mt-5 text-sm text-emerald-300">Você saiu do painel.</p>}

        {faltando.length > 0 ? (
          <p className="mt-6 rounded-xl border border-borda px-3 py-3 text-left text-xs text-suave">
            Falta configurar na Vercel: <span className="font-mono text-texto">{faltando.join(", ")}</span>.
          </p>
        ) : (
          <a
            href={`/api/painel/entrar?volta=${encodeURIComponent(volta)}`}
            className="mt-6 flex items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            <span className="invert">
              <LogoServico provedor="github" tamanho={22} />
            </span>
            Entrar com o GitHub
          </a>
        )}
      </div>
    </main>
  );
}
