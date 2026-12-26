import { json, opcoes } from "@/painel/http";
import { redirectValido, registrarCliente } from "@/painel/oauth";
import { bancoConfigurado } from "@/painel/config";

/** Registro dinâmico de cliente (RFC 7591), usado pelo Claude ao adicionar o conector. */
export async function POST(request: Request) {
  if (!bancoConfigurado()) return json({ error: "server_error" }, 503);
  let corpo: { redirect_uris?: unknown; client_name?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "JSON inválido." }, 400);
  }
  const uris = Array.isArray(corpo.redirect_uris) ? corpo.redirect_uris : [];
  if (uris.length < 1 || uris.length > 10 || !uris.every((u) => typeof u === "string" && u.length <= 500 && redirectValido(u)))
    return json({ error: "invalid_redirect_uri", error_description: "Use endereços https (ou http no localhost)." }, 400);
  const nome = typeof corpo.client_name === "string" ? corpo.client_name.slice(0, 200) : "Cliente MCP";
  try {
    const clientId = await registrarCliente(nome, uris as string[]);
    return json(
      {
        client_id: clientId,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: nome,
        redirect_uris: uris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      201,
    );
  } catch (e) {
    return json({ error: "server_error", error_description: e instanceof Error ? e.message : "" }, 429);
  }
}
export const OPTIONS = opcoes;
