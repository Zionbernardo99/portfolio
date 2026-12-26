import "server-only";
import { NextResponse } from "next/server";

/** Os endpoints do conector não usam cookie, então podem aceitar qualquer origem. */
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

export const json = (corpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  NextResponse.json(corpo, { status, headers: { ...CORS, "Cache-Control": "no-store", ...extra } });

export const opcoes = () => new NextResponse(null, { status: 204, headers: CORS });
