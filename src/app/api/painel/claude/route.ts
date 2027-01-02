import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { bancoConfigurado } from "@/painel/config";
import { iguais } from "@/painel/cripto";
import { chaveContador, registrarEvento } from "@/painel/tempo";

export const dynamic = "force-dynamic";

const MAXIMO = 4 * 1024;
const resposta = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Recebe o contador das conversas com o Claude (public/claude/contador.py):
 * uma batida quando o Zion manda mensagem e outra quando o Claude termina de
 * responder. Chega só a conversa e os repositórios abertos, nunca o texto.
 * A chave vem no cabeçalho X-Painel-Key (quem põe é o próprio ambiente do Claude).
 */
export async function POST(req: NextRequest) {
  if (!bancoConfigurado()) return resposta(503);
  const chave = req.headers.get("x-painel-key") ?? "";
  if (!chave || !iguais(chave, chaveContador())) return resposta(401);

  const bruto = await req.text();
  if (bruto.length > MAXIMO) return resposta(413);
  let corpo: unknown;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    return resposta(400);
  }
  try {
    await registrarEvento(corpo);
  } catch (e) {
    if (e instanceof ZodError) return resposta(400);
    throw e;
  }
  return resposta(204);
}
