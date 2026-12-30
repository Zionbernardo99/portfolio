import "server-only";
import { containerDoApp } from "./vps";

/**
 * Liga, desliga, reinicia e apaga os apps da VPS pela API do Coolify.
 *
 * A chave (COOLIFY_TOKEN) fica só na Vercel. Ela é criada no Coolify com as
 * permissões read, deploy e delete: não lê senhas nem muda configurações.
 */

const URL_COOLIFY = (process.env.COOLIFY_URL ?? "https://coolify.zionbernardo.tech").replace(/\/$/, "");
const token = () => process.env.COOLIFY_TOKEN ?? "";

export const coolifyLigado = () => token().length > 0;

export type TipoRecurso = "application" | "service" | "database";
export type AcaoApp = "ligar" | "desligar" | "reiniciar" | "apagar";
export const ACOES: AcaoApp[] = ["ligar", "desligar", "reiniciar", "apagar"];

export type RecursoCoolify = {
  tipo: TipoRecurso;
  uuid: string;
  nome: string;
  /** "running", "exited", "starting"... (a primeira parte do que o Coolify diz). */
  estado: string;
  /** Os endereços https que o app atende na VPS (o "Domains" dele no Coolify). */
  sites: string[];
};

const ROTA: Record<TipoRecurso, string> = { application: "applications", service: "services", database: "databases" };
const UUID = /^[a-z0-9]{12,40}$/;

class ErroCoolify extends Error {}

async function chamar(caminho: string, metodo: "GET" | "POST" | "DELETE" = "GET", espera = 10_000) {
  if (!coolifyLigado()) throw new ErroCoolify("Falta a chave do Coolify na Vercel (COOLIFY_TOKEN).");
  let r: Response;
  try {
    r = await fetch(`${URL_COOLIFY}/api/v1${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token()}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(espera),
    });
  } catch {
    throw new ErroCoolify("O Coolify não respondeu. Confira se a VPS está no ar.");
  }
  if (r.ok) return r.json().catch(() => ({}));
  const corpo = (await r.json().catch(() => ({}))) as { message?: string };
  const msg = corpo.message ?? "";
  if (r.status === 401) throw new ErroCoolify("A chave do Coolify não vale mais. Crie outra e troque na Vercel.");
  if (r.status === 403 && /disabled/i.test(msg)) throw new ErroCoolify("A API do Coolify está desligada. Ligue em Settings, Advanced, API Access.");
  if (r.status === 403 && /not allowed/i.test(msg)) throw new ErroCoolify("O Coolify está bloqueando o endereço da Vercel. Deixe a lista de IPs permitidos vazia.");
  if (r.status === 403) throw new ErroCoolify("A chave do Coolify não tem permissão para isso. Ela precisa de read, deploy e delete.");
  if (r.status === 404) throw new ErroCoolify("O Coolify não achou esse app. Ele pode já ter sido apagado.");
  if (r.status === 429) throw new ErroCoolify("O Coolify pediu para esperar um pouco antes do próximo pedido.");
  throw new ErroCoolify(`O Coolify recusou (erro ${r.status}).`);
}

type Bruto = { uuid?: unknown; name?: unknown; status?: unknown; fqdn?: unknown };

/** "https://a.com,https://b.com/" vira ["https://a.com", "https://b.com"]. */
function lerSites(fqdn: unknown): string[] {
  if (typeof fqdn !== "string") return [];
  const certos = fqdn
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter((u) => u.length <= 300 && URL.canParse(u) && new URL(u).protocol === "https:");
  return [...new Set(certos)].slice(0, 5);
}
const lerLista = (tipo: TipoRecurso, lista: unknown): RecursoCoolify[] =>
  (Array.isArray(lista) ? (lista as Bruto[]) : [])
    .filter((x) => typeof x.uuid === "string" && UUID.test(x.uuid))
    .map((x) => ({
      tipo,
      uuid: x.uuid as string,
      nome: typeof x.name === "string" ? x.name.slice(0, 80) : (x.uuid as string),
      estado: typeof x.status === "string" ? x.status.split(/[:(]/)[0] : "",
      sites: tipo === "application" ? lerSites(x.fqdn) : [],
    }));

/** Tudo o que o Coolify cuida na VPS. Sem chave, volta null. */
export async function recursosCoolify(): Promise<{ lista: RecursoCoolify[]; erro?: undefined } | { lista?: undefined; erro: string } | null> {
  if (!coolifyLigado()) return null;
  try {
    // A página da VPS espera no máximo 4 segundos pelo Coolify.
    const [apps, servicos, bancos] = await Promise.all([chamar("/applications", "GET", 4000), chamar("/services", "GET", 4000), chamar("/databases", "GET", 4000)]);
    return { lista: [...lerLista("application", apps), ...lerLista("service", servicos), ...lerLista("database", bancos)] };
  } catch (e) {
    return { erro: e instanceof ErroCoolify ? e.message : "Não deu para falar com o Coolify." };
  }
}

/**
 * O container de um app tem o código dele no nome: "uuid-20261229T133302" no
 * app, "uuid" no banco e "nome-uuid" no serviço.
 */
export function recursoDoContainer(container: string | null | undefined, lista: RecursoCoolify[]) {
  return lista.find((r) => containerDoApp(container, r.uuid)) ?? null;
}

const FEITO: Record<AcaoApp, string> = {
  ligar: "ligando",
  desligar: "desligando",
  reiniciar: "reiniciando",
  apagar: "apagando",
};

/**
 * Faz o pedido ao Coolify. Só age em algo que o próprio Coolify listou, e
 * apagar só vai se o nome digitado bater com o do app.
 */
export async function controlarRecurso(uuid: string, acao: AcaoApp, confirmacao = "") {
  if (!UUID.test(uuid) || !ACOES.includes(acao)) throw new Error("Pedido inválido.");
  const recursos = await recursosCoolify();
  if (!recursos) throw new Error("Falta a chave do Coolify na Vercel (COOLIFY_TOKEN).");
  if (recursos.erro !== undefined) throw new Error(recursos.erro);
  const r = recursos.lista.find((x) => x.uuid === uuid);
  if (!r) throw new Error("O Coolify não achou esse app. Ele pode já ter sido apagado.");

  const base = `/${ROTA[r.tipo]}/${r.uuid}`;
  try {
    if (acao === "apagar") {
      if (confirmacao.trim() !== r.nome) throw new Error(`Para apagar, escreva o nome exatamente: ${r.nome}`);
      const q = new URLSearchParams({
        delete_configurations: "true",
        delete_volumes: "true",
        docker_cleanup: "true",
        delete_connected_networks: "true",
        delete_backups: "false",
      });
      await chamar(`${base}?${q}`, "DELETE");
    } else {
      const fim = acao === "ligar" ? "start" : acao === "desligar" ? "stop" : "restart";
      await chamar(`${base}/${fim}`, "POST");
    }
  } catch (e) {
    if (e instanceof ErroCoolify || (e instanceof Error && e.message.startsWith("Para apagar"))) throw new Error(e.message);
    throw new Error("Não deu para falar com o Coolify.");
  }
  return { nome: r.nome, texto: `Pedido enviado: o Coolify está ${FEITO[acao]} ${r.nome}. Leva alguns segundos.` };
}
