import "server-only";

/**
 * Tudo que o painel precisa vem de variáveis de ambiente da Vercel.
 * Nenhum valor secreto fica no código: este repositório é público.
 */
export const config = {
  /** Endereço público do site, usado no login e no conector. */
  url: (process.env.PAINEL_URL ?? "https://zionbernardo.vercel.app").replace(/\/$/, ""),
  /** Conexão do Postgres (Supabase, "Transaction pooler"). */
  bancoUrl: process.env.DATABASE_URL ?? "",
  /** App OAuth do GitHub usado no login. */
  githubClientId: process.env.GITHUB_CLIENT_ID ?? "",
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
  /** Só esta conta do GitHub entra (o id não muda nem se o nome de usuário mudar). */
  donoGithubId: Number(process.env.PAINEL_GITHUB_ID ?? "221614906"),
  segredo: process.env.PAINEL_SEGREDO ?? "",
  chaves: {
    github: process.env.PAINEL_GITHUB_TOKEN ?? "",
    vercel: process.env.PAINEL_VERCEL_TOKEN ?? "",
    vercelTime: process.env.PAINEL_VERCEL_TIME ?? "",
    netlify: process.env.PAINEL_NETLIFY_TOKEN ?? "",
    cloudflare: process.env.PAINEL_CLOUDFLARE_TOKEN ?? "",
    supabase: process.env.PAINEL_SUPABASE_TOKEN ?? "",
    neon: process.env.PAINEL_NEON_TOKEN ?? "",
  },
};

export const bancoConfigurado = () => config.bancoUrl.length > 0;
export const loginConfigurado = () =>
  bancoConfigurado() && config.githubClientId.length > 0 && config.githubClientSecret.length > 0;
