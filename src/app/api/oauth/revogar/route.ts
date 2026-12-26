import { json, opcoes } from "@/painel/http";
import { revogarPorValor } from "@/painel/oauth";
import { bancoConfigurado } from "@/painel/config";

/** RFC 7009: responde 200 mesmo se o token não existir. */
export async function POST(request: Request) {
  if (!bancoConfigurado()) return json({}, 200);
  const f = new URLSearchParams(await request.text());
  await revogarPorValor(f.get("token") ?? "").catch(() => {});
  return json({});
}
export const OPTIONS = opcoes;
