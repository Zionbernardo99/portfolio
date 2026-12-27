import { NextResponse } from "next/server";
import { bancoConfigurado, config } from "@/painel/config";
import { CORS, json, opcoes } from "@/painel/http";
import { atender } from "@/painel/mcp";
import { validarAcesso } from "@/painel/oauth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const naoAutorizado = () =>
  json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Entre pelo conector: falta autorização." } }, 401, {
    "WWW-Authenticate": `Bearer realm="painel", resource_metadata="${config.url}/.well-known/oauth-protected-resource/api/mcp", scope="painel"`,
  });

export async function POST(request: Request) {
  if (!bancoConfigurado()) return json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Painel sem banco." } }, 503);
  const token = await validarAcesso(request.headers.get("authorization")).catch(() => null);
  if (!token) return naoAutorizado();

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400);
  }

  if (Array.isArray(corpo)) {
    if (corpo.length > 20) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Lote grande demais" } }, 400);
    const respostas = (await Promise.all(corpo.map((m) => atender(m)))).filter(Boolean);
    return respostas.length ? json(respostas) : new NextResponse(null, { status: 202, headers: CORS });
  }
  const r = await atender(corpo as Parameters<typeof atender>[0]);
  return r ? json(r) : new NextResponse(null, { status: 202, headers: CORS });
}

/** Sem fluxo SSE: o servidor só responde a pedidos. */
export async function GET(request: Request) {
  const token = await validarAcesso(request.headers.get("authorization")).catch(() => null);
  if (!token) return naoAutorizado();
  return new NextResponse(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
}

export const DELETE = () => new NextResponse(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
export const OPTIONS = opcoes;
