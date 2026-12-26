import { json, opcoes } from "@/painel/http";
import { ErroOAuth, renovar, trocarCodigo } from "@/painel/oauth";
import { bancoConfigurado } from "@/painel/config";

async function ler(request: Request) {
  const tipo = request.headers.get("content-type") ?? "";
  if (tipo.includes("application/json")) {
    const j = (await request.json()) as Record<string, unknown>;
    return (k: string) => (typeof j[k] === "string" ? (j[k] as string) : "");
  }
  const f = new URLSearchParams(await request.text());
  return (k: string) => f.get(k) ?? "";
}

export async function POST(request: Request) {
  if (!bancoConfigurado()) return json({ error: "server_error" }, 503);
  try {
    const p = await ler(request);
    const tipo = p("grant_type");
    if (tipo === "authorization_code") {
      return json(
        await trocarCodigo({
          codigo: p("code"),
          clientId: p("client_id"),
          redirectUri: p("redirect_uri"),
          verificador: p("code_verifier"),
        }),
      );
    }
    if (tipo === "refresh_token") return json(await renovar({ renovacao: p("refresh_token"), clientId: p("client_id") || undefined }));
    return json({ error: "unsupported_grant_type" }, 400);
  } catch (e) {
    if (e instanceof ErroOAuth) return json({ error: e.codigo, error_description: e.message }, 400);
    return json({ error: "server_error" }, 500);
  }
}
export const OPTIONS = opcoes;
