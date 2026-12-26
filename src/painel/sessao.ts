import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { assinar, conferir } from "./cripto";
import { config, loginConfigurado } from "./config";

export const COOKIE_SESSAO = "painel_sessao";
export const COOKIE_ESTADO = "painel_login";
const SETE_DIAS = 7 * 24 * 3600;

export type Sessao = { sub: number; login: string; avatar: string };

const seguro = () => config.url.startsWith("https://");

export async function lerSessao(): Promise<Sessao | null> {
  if (!loginConfigurado()) return null;
  const valor = (await cookies()).get(COOKIE_SESSAO)?.value;
  const dados = conferir<Sessao & { tipo?: string }>(valor);
  if (!dados || dados.tipo !== "sessao" || dados.sub !== config.donoGithubId) return null;
  return { sub: dados.sub, login: dados.login, avatar: dados.avatar };
}

export async function gravarSessao(sessao: Sessao) {
  (await cookies()).set(COOKIE_SESSAO, assinar({ ...sessao, tipo: "sessao" }, SETE_DIAS), {
    httpOnly: true,
    secure: seguro(),
    sameSite: "lax",
    path: "/",
    maxAge: SETE_DIAS,
  });
}

export async function apagarSessao() {
  (await cookies()).delete(COOKIE_SESSAO);
}

/** Só caminhos internos, para o "volta" do login não virar redirecionamento aberto. */
export function caminhoSeguro(volta: unknown, padrao = "/painel") {
  if (typeof volta !== "string") return padrao;
  if (!volta.startsWith("/") || volta.startsWith("//") || volta.includes("\\")) return padrao;
  return volta;
}

/** Use no começo de toda página e ação do painel. */
export async function exigirDono(volta = "/painel"): Promise<Sessao> {
  const sessao = await lerSessao();
  if (!sessao) redirect(`/painel/entrar?volta=${encodeURIComponent(caminhoSeguro(volta))}`);
  return sessao;
}
