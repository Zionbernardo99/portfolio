import { NextResponse, type NextRequest } from "next/server";
import { aleatorio, assinar } from "@/painel/cripto";
import { config, loginConfigurado } from "@/painel/config";
import { COOKIE_ESTADO, caminhoSeguro } from "@/painel/sessao";

/** Começa o login: manda para o GitHub com um "state" amarrado a um cookie. */
export async function GET(request: NextRequest) {
  if (!loginConfigurado()) return NextResponse.redirect(new URL("/painel/entrar?erro=config", config.url));

  const volta = caminhoSeguro(request.nextUrl.searchParams.get("volta"));
  const estado = aleatorio(24);
  const destino = new URL("https://github.com/login/oauth/authorize");
  destino.searchParams.set("client_id", config.githubClientId);
  destino.searchParams.set("redirect_uri", `${config.url}/api/painel/github`);
  destino.searchParams.set("state", estado);
  destino.searchParams.set("allow_signup", "false");

  const resposta = NextResponse.redirect(destino);
  resposta.cookies.set(COOKIE_ESTADO, assinar({ estado, volta }, 600), {
    httpOnly: true,
    secure: config.url.startsWith("https://"),
    sameSite: "lax",
    path: "/api/painel",
    maxAge: 600,
  });
  return resposta;
}
