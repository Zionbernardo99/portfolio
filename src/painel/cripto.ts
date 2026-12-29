import "server-only";
import { createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { config } from "./config";

export const aleatorio = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (texto: string) => createHash("sha256").update(texto).digest("base64url");

let chaveCache: Buffer | null = null;

/**
 * Segredo de onde saem as chaves do painel. Usa PAINEL_SEGREDO se existir;
 * senão deriva dos segredos que o painel já precisa ter, para não exigir mais
 * uma variável. Trocar qualquer um deles desloga e muda o endereço dos avisos
 * do Coolify (ver avisos.ts).
 */
function base() {
  const b = config.segredo || `${config.bancoUrl}|${config.githubClientSecret}`;
  if (b.length < 32) throw new Error("Painel sem segredo configurado.");
  return b;
}

/** Chave das assinaturas (cookie de sessão e estado do login). */
function chave() {
  if (chaveCache) return chaveCache;
  chaveCache = Buffer.from(hkdfSync("sha256", base(), "painel-zion", "assinatura-v1", 32));
  return chaveCache;
}

/** Chave separada para outro uso: saber uma não revela a outra. */
export const chaveDerivada = (uso: string) =>
  Buffer.from(hkdfSync("sha256", base(), "painel-zion", uso, 32)).toString("base64url");

/** Assina um objeto com validade (segundos). */
export function assinar(dados: Record<string, unknown>, validadeSeg: number) {
  const corpo = Buffer.from(JSON.stringify({ ...dados, exp: Math.floor(Date.now() / 1000) + validadeSeg })).toString(
    "base64url",
  );
  const assinatura = createHmac("sha256", chave()).update(corpo).digest("base64url");
  return `${corpo}.${assinatura}`;
}

export function conferir<T = Record<string, unknown>>(valor: string | undefined | null): T | null {
  if (!valor) return null;
  const [corpo, assinatura] = valor.split(".");
  if (!corpo || !assinatura) return null;
  const esperada = createHmac("sha256", chave()).update(corpo).digest();
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
    if (typeof dados.exp !== "number" || dados.exp < Date.now() / 1000) return null;
    return dados as T;
  } catch {
    return null;
  }
}

export function iguais(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
