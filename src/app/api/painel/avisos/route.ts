import { NextResponse, type NextRequest } from "next/server";
import { chaveAvisos, registrarAviso } from "@/painel/avisos";
import { bancoConfigurado } from "@/painel/config";
import { iguais } from "@/painel/cripto";

export const dynamic = "force-dynamic";

/** Um aviso do Coolify tem poucos campos; acima disso não é ele. */
const MAXIMO = 32 * 1024;

const resposta = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Recebe os avisos do Coolify (Notifications → Webhook).
 * Endereço: /api/painel/avisos?chave=..., visto no painel em Infraestrutura.
 */
export async function POST(req: NextRequest) {
  if (!bancoConfigurado()) return resposta(503);

  const chave = req.nextUrl.searchParams.get("chave") ?? "";
  if (!chave || !iguais(chave, chaveAvisos())) return resposta(401);

  const tamanho = Number(req.headers.get("content-length") ?? 0);
  if (tamanho > MAXIMO) return resposta(413);
  const bruto = await req.text();
  if (bruto.length > MAXIMO) return resposta(413);

  let corpo: unknown;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    return resposta(400);
  }
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return resposta(400);

  await registrarAviso(corpo as Record<string, unknown>);
  return resposta(204);
}
