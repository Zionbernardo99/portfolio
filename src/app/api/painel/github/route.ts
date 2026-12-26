import { NextResponse, type NextRequest } from "next/server";
import { conferir, iguais } from "@/painel/cripto";
import { config, loginConfigurado } from "@/painel/config";
import { COOKIE_ESTADO, gravarSessao } from "@/painel/sessao";

/** Volta do GitHub: confere o state, troca o código e só deixa entrar a conta do Zion. */
export async function GET(request: NextRequest) {
  const erro = (motivo: string) => {
    const r = NextResponse.redirect(new URL(`/painel/entrar?erro=${motivo}`, config.url));
    r.cookies.delete({ name: COOKIE_ESTADO, path: "/api/painel" });
    return r;
  };
  if (!loginConfigurado()) return erro("config");

  const codigo = request.nextUrl.searchParams.get("code");
  const estado = request.nextUrl.searchParams.get("state");
  const guardado = conferir<{ estado: string; volta: string }>(request.cookies.get(COOKIE_ESTADO)?.value);
  if (!codigo || !estado || !guardado || !iguais(estado, guardado.estado)) return erro("estado");

  try {
    const troca = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: config.githubClientId,
        client_secret: config.githubClientSecret,
        code: codigo,
        redirect_uri: `${config.url}/api/painel/github`,
      }),
      cache: "no-store",
    });
    const token = (await troca.json()) as { access_token?: string };
    if (!token.access_token) return erro("github");

    const eu = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    const usuario = (await eu.json()) as { id?: number; login?: string; avatar_url?: string };

    // O token do GitHub não é guardado: só serviu para saber quem é.
    if (usuario.id !== config.donoGithubId) return erro("conta");

    await gravarSessao({ sub: usuario.id, login: usuario.login ?? "", avatar: usuario.avatar_url ?? "" });
    const r = NextResponse.redirect(new URL(guardado.volta, config.url));
    r.cookies.delete({ name: COOKIE_ESTADO, path: "/api/painel" });
    return r;
  } catch {
    return erro("github");
  }
}
