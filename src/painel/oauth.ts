import "server-only";
import { createHash } from "node:crypto";
import { aleatorio, sha256 } from "./cripto";
import { config } from "./config";
import { sql } from "./db";

/**
 * Servidor OAuth 2.1 mínimo para o conector do Claude: registro dinâmico de
 * cliente, código com PKCE (S256) e tokens que só existem como hash no banco.
 * Quem autoriza é sempre o Zion, logado pelo GitHub, numa tela de permissão.
 */

export const ESCOPO = "painel";
const VIDA_CODIGO = 5 * 60;
const VIDA_ACESSO = 8 * 3600;
const VIDA_RENOVACAO = 90 * 24 * 3600;

export const recursoMcp = () => `${config.url}/api/mcp`;

export function metadadosServidor() {
  return {
    issuer: config.url,
    authorization_endpoint: `${config.url}/painel/autorizar`,
    token_endpoint: `${config.url}/api/oauth/token`,
    registration_endpoint: `${config.url}/api/oauth/registrar`,
    revocation_endpoint: `${config.url}/api/oauth/revogar`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [ESCOPO],
  };
}

export function metadadosRecurso() {
  return {
    resource: recursoMcp(),
    authorization_servers: [config.url],
    scopes_supported: [ESCOPO],
    bearer_methods_supported: ["header"],
    resource_name: "Painel do Zion",
  };
}

// ─── Clientes ──────────────────────────────────────────────────────────────

export type Cliente = { client_id: string; nome: string; redirect_uris: string[] };

/** https em qualquer lugar; http só no próprio computador (Claude Code, MCP Inspector). */
export function redirectValido(uri: string) {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return false;
  } catch {
    return false;
  }
}

export async function registrarCliente(nome: string, redirects: string[]) {
  const s = sql();
  // Limpa registros velhos que nunca chegaram a ter token.
  await s`delete from oauth_clientes c where c.criado_em < now() - interval '1 day'
    and not exists (select 1 from oauth_tokens t where t.client_id = c.client_id)`;
  // Registro é público: se alguém lotar, os mais antigos que nunca foram autorizados saem,
  // e o conector de verdade nunca fica sem lugar.
  await s`delete from oauth_clientes where client_id in (
    select c.client_id from oauth_clientes c
    where not exists (select 1 from oauth_tokens t where t.client_id = c.client_id)
    order by c.criado_em desc offset 100)`;
  const [{ total }] = await s<{ total: number }[]>`select count(*)::int as total from oauth_clientes`;
  if (total >= 200) throw new Error("Muitos clientes registrados.");
  const clientId = `cli_${aleatorio(18)}`;
  await s`insert into oauth_clientes (client_id, nome, redirect_uris)
    values (${clientId}, ${nome.slice(0, 200)}, ${redirects})`;
  return clientId;
}

export async function acharCliente(clientId: string) {
  const [c] = await sql()<Cliente[]>`select client_id, nome, redirect_uris from oauth_clientes where client_id = ${clientId}`;
  return c ?? null;
}

// ─── Códigos ───────────────────────────────────────────────────────────────

export async function criarCodigo(clientId: string, redirectUri: string, codeChallenge: string) {
  const codigo = aleatorio(32);
  await sql()`insert into oauth_codigos (codigo_hash, client_id, redirect_uri, code_challenge, expira_em)
    values (${sha256(codigo)}, ${clientId}, ${redirectUri}, ${codeChallenge}, now() + ${VIDA_CODIGO} * interval '1 second')`;
  return codigo;
}

type Tokens = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };

async function emitir(clientId: string): Promise<Tokens> {
  const acesso = `pzt_${aleatorio(32)}`;
  const renovacao = `pzr_${aleatorio(32)}`;
  await sql()`insert into oauth_tokens (client_id, access_hash, refresh_hash, expira_em, refresh_expira_em)
    values (${clientId}, ${sha256(acesso)}, ${sha256(renovacao)},
      now() + ${VIDA_ACESSO} * interval '1 second', now() + ${VIDA_RENOVACAO} * interval '1 second')`;
  return { access_token: acesso, token_type: "Bearer", expires_in: VIDA_ACESSO, refresh_token: renovacao, scope: ESCOPO };
}

export class ErroOAuth extends Error {
  constructor(
    public codigo: string,
    descricao: string,
  ) {
    super(descricao);
  }
}

export async function trocarCodigo(p: { codigo: string; clientId: string; redirectUri: string; verificador: string }) {
  if (!p.codigo || !p.clientId || !p.verificador || !p.redirectUri) throw new ErroOAuth("invalid_request", "Faltam parâmetros.");
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(p.verificador)) throw new ErroOAuth("invalid_grant", "code_verifier inválido.");
  // Marca como usado na mesma instrução: o código vale uma vez só.
  const [c] = await sql()<{ client_id: string; redirect_uri: string; code_challenge: string }[]>`
    update oauth_codigos set usado_em = now()
    where codigo_hash = ${sha256(p.codigo)} and usado_em is null and expira_em > now()
    returning client_id, redirect_uri, code_challenge`;
  if (!c) throw new ErroOAuth("invalid_grant", "Código inválido, vencido ou já usado.");
  if (c.client_id !== p.clientId) throw new ErroOAuth("invalid_grant", "O código é de outro cliente.");
  if (c.redirect_uri !== p.redirectUri) throw new ErroOAuth("invalid_grant", "redirect_uri diferente.");
  const desafio = createHash("sha256").update(p.verificador).digest("base64url");
  if (desafio !== c.code_challenge) throw new ErroOAuth("invalid_grant", "PKCE não confere.");
  await sql()`delete from oauth_codigos where expira_em < now() - interval '1 hour'`;
  return emitir(c.client_id);
}

export async function renovar(p: { renovacao: string; clientId?: string }) {
  if (!p.renovacao) throw new ErroOAuth("invalid_request", "Falta o refresh_token.");
  // Renovação gira: o token antigo para de valer na hora.
  const [t] = await sql()<{ client_id: string }[]>`
    update oauth_tokens set revogado_em = now()
    where refresh_hash = ${sha256(p.renovacao)} and revogado_em is null and refresh_expira_em > now()
    returning client_id`;
  if (!t) {
    // Um refresh_token girado há mais de 2 minutos voltando é sinal de cópia roubada:
    // derruba a conexão inteira. (Os 2 minutos cobrem o Claude repetindo um pedido que caiu.)
    await sql()`update oauth_tokens set revogado_em = now()
      where revogado_em is null and client_id in (select client_id from oauth_tokens
        where refresh_hash = ${sha256(p.renovacao)} and revogado_em < now() - interval '2 minutes')`;
    throw new ErroOAuth("invalid_grant", "refresh_token inválido ou vencido.");
  }
  if (p.clientId && p.clientId !== t.client_id) throw new ErroOAuth("invalid_grant", "O token é de outro cliente.");
  return emitir(t.client_id);
}

/** Confere o token do cabeçalho Authorization. */
export async function validarAcesso(cabecalho: string | null) {
  const m = cabecalho?.match(/^Bearer\s+(pzt_[A-Za-z0-9_-]{20,})$/);
  if (!m) return null;
  const [t] = await sql()<{ id: string; client_id: string }[]>`
    update oauth_tokens set ultimo_uso = now()
    where access_hash = ${sha256(m[1])} and revogado_em is null and expira_em > now()
    returning id, client_id`;
  return t ?? null;
}

export async function revogarPorValor(valor: string) {
  if (!valor) return;
  const h = sha256(valor);
  await sql()`update oauth_tokens set revogado_em = now()
    where (access_hash = ${h} or refresh_hash = ${h}) and revogado_em is null`;
}

export async function revogarToken(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await sql()`update oauth_tokens set revogado_em = now() where id = ${id} and revogado_em is null`;
}

export async function listarConexoes() {
  return sql()<{ id: string; nome: string; criado_em: Date; ultimo_uso: Date | null; refresh_expira_em: Date }[]>`
    select t.id, c.nome, t.criado_em, t.ultimo_uso, t.refresh_expira_em
    from oauth_tokens t join oauth_clientes c on c.client_id = t.client_id
    where t.revogado_em is null and t.refresh_expira_em > now()
    order by coalesce(t.ultimo_uso, t.criado_em) desc`;
}
