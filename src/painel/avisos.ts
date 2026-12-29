import "server-only";
import { chaveDerivada } from "./cripto";
import { sql } from "./db";
import type { Tom } from "./servicos";

/**
 * Avisos que o Coolify manda por webhook (deploy, app parado, disco, backup).
 *
 * O Coolify só sabe fazer um POST simples num endereço, sem cabeçalho próprio,
 * então a senha vai no próprio endereço (?chave=...). A chave é derivada do
 * segredo do painel: não precisa de variável nova na Vercel, e quem está logado
 * no painel vê o endereço pronto para colar no Coolify.
 */
export const chaveAvisos = () => chaveDerivada("avisos-coolify-v1");

export type Aviso = {
  numero: number;
  evento: string;
  sucesso: boolean | null;
  mensagem: string;
  alvo: string;
  link: string;
  recebido_em: string;
  visto_em: string | null;
};

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const endereco = (v: unknown) => {
  const t = texto(v, 500);
  return /^https?:\/\//i.test(t) ? t : "";
};

/** Guarda um aviso. Recebe o corpo do Coolify como veio. */
export async function registrarAviso(corpo: Record<string, unknown>) {
  const evento = texto(corpo.event, 60) || "desconhecido";
  const sucesso = typeof corpo.success === "boolean" ? corpo.success : null;
  const alvo =
    texto(corpo.application_name, 120) ||
    texto(corpo.resource_name, 120) ||
    texto(corpo.database_name, 120) ||
    texto(corpo.task_name, 120) ||
    texto(corpo.server_name, 120);
  const link = endereco(corpo.deployment_url) || endereco(corpo.url);
  const s = sql();
  await s`
    insert into avisos (evento, sucesso, mensagem, alvo, link, dados)
    values (${evento}, ${sucesso}, ${texto(corpo.message, 500)}, ${alvo}, ${link}, ${s.json(corpo as never)})
  `;
  await s`delete from avisos where recebido_em < now() - interval '90 days'`;
}

export async function listarAvisos(limite = 20): Promise<Aviso[]> {
  return sql()<Aviso[]>`
    select numero, evento, sucesso, mensagem, alvo, link, recebido_em, visto_em
    from avisos order by recebido_em desc limit ${limite}
  `;
}

export async function marcarAvisosVistos() {
  await sql()`update avisos set visto_em = now() where visto_em is null`;
}

// ─── Como cada aviso aparece no painel ────────────────────────────────────

const nomes: Record<string, string> = {
  test: "Aviso de teste",
  deployment_success: "Atualização publicada",
  deployment_failed: "Deploy falhou",
  status_changed: "App parou",
  container_restarted: "App reiniciou sozinho",
  container_stopped: "App parou",
  backup_success: "Backup feito",
  backup_failed: "Backup falhou",
  backup_success_with_s3_warning: "Backup feito só na VPS",
  task_success: "Tarefa agendada rodou",
  task_failed: "Tarefa agendada falhou",
  task_disabled: "Tarefa agendada desligada",
  server_reachable: "Servidor voltou",
  server_unreachable: "Servidor fora do ar",
  high_disk_usage: "Disco quase cheio",
  docker_cleanup_success: "Limpeza do Docker feita",
  docker_cleanup_failed: "Limpeza do Docker falhou",
  server_patch_check_error: "Checagem de atualizações falhou",
  traefik_version_outdated: "Proxy desatualizado",
  ssl_certificate_renewal: "Cadeado HTTPS renovado",
};

const alertas = new Set([
  "high_disk_usage",
  "backup_success_with_s3_warning",
  "task_disabled",
  "traefik_version_outdated",
  "server_patch_check_error",
  "container_restarted",
]);

export function comoMostrar(a: Aviso): { titulo: string; tom: Tom } {
  const titulo = nomes[a.evento] ?? (a.mensagem || a.evento);
  const tom: Tom = alertas.has(a.evento) ? "alerta" : a.sucesso === true ? "ok" : a.sucesso === false ? "erro" : "neutro";
  return { titulo, tom };
}
