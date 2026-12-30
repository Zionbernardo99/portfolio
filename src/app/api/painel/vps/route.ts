import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { bancoConfigurado } from "@/painel/config";
import { iguais } from "@/painel/cripto";
import { recursosCoolify } from "@/painel/coolify";
import { chaveMedidor, registrarLeitura, sitesParaMedir } from "@/painel/vps";

export const dynamic = "force-dynamic";

/** Uma leitura tem poucos KB; acima disso não é o medidor. */
const MAXIMO = 64 * 1024;

const resposta = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Recebe as leituras do medidor da VPS (public/vps/medidor.py), a cada 5 minutos.
 * Endereço: /api/painel/vps?chave=..., visto no painel na página VPS.
 * A resposta diz quais sites o medidor deve conferir na próxima vez.
 */
export async function POST(req: NextRequest) {
  if (!bancoConfigurado()) return resposta(503);

  const chave = req.nextUrl.searchParams.get("chave") ?? "";
  if (!chave || !iguais(chave, chaveMedidor())) return resposta(401);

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
  try {
    await registrarLeitura(corpo);
  } catch (e) {
    if (e instanceof ZodError) return resposta(400);
    throw e;
  }
  // Os sites dos projetos e os que os apps da VPS atendem (o Coolify diz quais).
  const [projetos, coolify] = await Promise.all([sitesParaMedir(), recursosCoolify()]);
  const sites = [...new Set([...projetos, ...(coolify?.lista ?? []).flatMap((r) => r.sites)])].slice(0, 40);
  return NextResponse.json({ sites }, { headers: { "Cache-Control": "no-store" } });
}
