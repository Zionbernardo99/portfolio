import "server-only";
import { z } from "zod";
import { chaveDerivada } from "./cripto";
import { sql } from "./db";
import { paraCentavos } from "./dinheiro";

/**
 * A VPS: dados de pagamento (o Zion preenche no painel) e as leituras que o
 * medidor da própria VPS (public/vps/medidor.py) manda a cada 5 minutos.
 *
 * Assim como os avisos do Coolify, a senha vai no endereço (?chave=...),
 * derivada do segredo do painel. Nenhuma chave da Hostinger fica guardada.
 */
export const chaveMedidor = () => chaveDerivada("vps-medidor-v1");

// ─── Leitura que chega da VPS ──────────────────────────────────────────────

const n = z.number().finite();
const inteiro = z.number().int().min(0);
const txt = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max))
    .nullable()
    .optional();
const usado = z.object({ total: inteiro, usada: inteiro }).nullable().optional();

export const esquemaLeitura = z.object({
  versao: z.number().int(),
  medido_em: inteiro,
  sistema: z
    .object({
      host: txt(80),
      nome: txt(80),
      kernel: txt(80),
      ligado_desde: inteiro.nullable().optional(),
      reiniciar: z.boolean().nullable().optional(),
    })
    .nullable()
    .optional(),
  cpu: z.object({
    nucleos: z.number().int().min(1).max(512),
    uso: n.min(0).max(100).nullable().optional(),
    carga: z.array(n).max(3).nullable().optional(),
  }),
  ram: usado,
  swap: usado,
  disco: z.object({ total: inteiro, usado: inteiro }).nullable().optional(),
  apps: z
    .array(
      z.object({
        nome: txt(80),
        container: txt(80),
        projeto: txt(80),
        tipo: txt(20),
        estado: txt(20),
        saude: z.enum(["saudavel", "doente"]).nullable().optional(),
        cpu: n.min(0).transform((x) => Math.min(100, x)),
        ram: inteiro,
      }),
    )
    .max(100)
    .nullable()
    .optional(),
  versoes: z.object({ docker: txt(40), coolify: txt(40) }).nullable().optional(),
  seguranca: z
    .object({
      fail2ban: z.boolean().nullable().optional(),
      bloqueados: inteiro.nullable().optional(),
      bloqueados_total: inteiro.nullable().optional(),
      ssh_senha: z.boolean().nullable().optional(),
      ssh_root: txt(40),
      atualizacao_automatica: z.boolean().nullable().optional(),
      pendentes: inteiro.nullable().optional(),
      pendentes_seguranca: inteiro.nullable().optional(),
    })
    .nullable()
    .optional(),
  backup: z
    .object({ quantos: inteiro, ultimo: inteiro.nullable().optional(), tamanho: inteiro.nullable().optional() })
    .nullable()
    .optional(),
  bancos: z
    .array(
      z.object({
        nome: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
        ativo: z.boolean(),
        quantos: inteiro,
        ultimo: inteiro.nullable().optional(),
        tamanho: inteiro.nullable().optional(),
        tentado: inteiro.nullable().optional(),
        erro: txt(300),
      }),
    )
    .max(20)
    .nullable()
    .optional(),
  sites: z
    .array(
      z.object({
        url: z.string().url().max(500).startsWith("https://"),
        status: z.number().int().min(100).max(599).nullable().optional(),
        ms: inteiro.nullable().optional(),
        erro: txt(60),
        /** Quando o certificado do https vence (segundos desde 1970). Medidor 5 em diante. */
        validade: inteiro.nullable().optional(),
      }),
    )
    .max(40)
    .nullable()
    .optional(),
});

export type Leitura = z.output<typeof esquemaLeitura>;
export type App = NonNullable<Leitura["apps"]>[number];
export type Site = NonNullable<Leitura["sites"]>[number];
export type Banco = NonNullable<Leitura["bancos"]>[number];

/**
 * Os endereços que o medidor confere: o site de cada projeto que não é do
 * trabalho nem está arquivado. Vão na resposta de cada leitura.
 */
export async function sitesParaMedir() {
  const linhas = await sql()<{ site_url: string }[]>`
    select distinct site_url from projetos
    where site_url ~ '^https://' and tipo <> 'trabalho' and situacao <> 'arquivado'
    order by site_url limit 40
  `;
  return linhas.map((l) => l.site_url);
}

/** Guarda uma leitura. Mais de uma por minuto é ignorada; guarda 8 dias. */
export async function registrarLeitura(corpo: unknown) {
  const leitura = esquemaLeitura.parse(corpo);
  const s = sql();
  const [recente] = await s<{ ok: boolean }[]>`
    select true as ok from vps_leituras where recebido_em > now() - interval '60 seconds' limit 1
  `;
  if (recente) return false;
  await s`insert into vps_leituras (dados) values (${s.json(leitura as never)})`;
  await s`delete from vps_leituras where recebido_em < now() - interval '8 days'`;
  await somarSites(leitura.sites ?? []);
  return true;
}

/** Soma a conferência de cada site no resumo do dia (histórico de 90 dias). */
async function somarSites(sites: Site[]) {
  if (!sites.length) return;
  const s = sql();
  const linhas = sites.map((x) => {
    const ok = situacaoSite(x).tom === "ok";
    const ms = ok && typeof x.ms === "number" ? x.ms : null;
    return { url: x.url, no_ar: ok ? 1 : 0, ms_soma: ms ?? 0, ms_n: ms === null ? 0 : 1 };
  });
  await s`
    insert into site_dias (url, dia, checagens, no_ar, ms_soma, ms_n)
    select x.url, (now() at time zone 'America/Sao_Paulo')::date, 1, x.no_ar, x.ms_soma, x.ms_n
    from jsonb_to_recordset(${s.json(linhas as never)}) as x(url text, no_ar int, ms_soma bigint, ms_n int)
    on conflict (url, dia) do update set
      checagens = site_dias.checagens + 1,
      no_ar = site_dias.no_ar + excluded.no_ar,
      ms_soma = site_dias.ms_soma + excluded.ms_soma,
      ms_n = site_dias.ms_n + excluded.ms_n`;
  await s`delete from site_dias where dia < (now() at time zone 'America/Sao_Paulo')::date - 90`;
}

/** "https://site.com/" e "https://site.com" são o mesmo endereço. */
export const semBarra = (url: string) => url.replace(/\/+$/, "");

export type DiaSite = { dia: string; pct: number | null };
export type HistoricoSite = {
  /** Os últimos 30 dias, do mais antigo para hoje (pct null = sem conferência). */
  dias: DiaSite[];
  /** No ar nos últimos 30 dias, em %. */
  pct: number | null;
  /** Tempo médio de resposta nos últimos 30 dias. */
  ms: number | null;
};

/** Os últimos 30 dias de cada site. */
export async function historicoSites(): Promise<Map<string, HistoricoSite>> {
  const s = sql();
  const linhas = await s<{ url: string; dia: string; checagens: number; no_ar: number; ms_soma: string; ms_n: number }[]>`
    select url, to_char(dia, 'YYYY-MM-DD') as dia, checagens, no_ar, ms_soma::text, ms_n
    from site_dias
    where dia > (now() at time zone 'America/Sao_Paulo')::date - 30
    order by dia`;
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [a, m, d] = hoje.split("-").map(Number);
  const trinta = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(a, m - 1, d - 29 + i)).toISOString().slice(0, 10));
  const porUrl = new Map<string, (typeof linhas)[number][]>();
  // Com ou sem a barra no fim é o mesmo site.
  for (const l of linhas) {
    const k = semBarra(l.url);
    porUrl.set(k, [...(porUrl.get(k) ?? []), l]);
  }
  const saida = new Map<string, HistoricoSite>();
  for (const [url, ls] of porUrl) {
    const doDia = new Map<string, { checagens: number; no_ar: number }>();
    for (const l of ls) {
      const x = doDia.get(l.dia) ?? { checagens: 0, no_ar: 0 };
      doDia.set(l.dia, { checagens: x.checagens + l.checagens, no_ar: x.no_ar + l.no_ar });
    }
    const checagens = ls.reduce((t, l) => t + l.checagens, 0);
    const noAr = ls.reduce((t, l) => t + l.no_ar, 0);
    const msN = ls.reduce((t, l) => t + l.ms_n, 0);
    const msSoma = ls.reduce((t, l) => t + Number(l.ms_soma), 0);
    saida.set(url, {
      dias: trinta.map((dia) => {
        const l = doDia.get(dia);
        return { dia, pct: l && l.checagens ? (100 * l.no_ar) / l.checagens : null };
      }),
      pct: checagens ? (100 * noAr) / checagens : null,
      ms: msN ? Math.round(msSoma / msN) : null,
    });
  }
  return saida;
}

export async function ultimaLeitura() {
  const [l] = await sql()<{ recebido_em: string; dados: Leitura; desligados: string[] }[]>`
    select recebido_em, dados, coalesce((select desligados from vps where id = 1), '{}') as desligados
    from vps_leituras order by recebido_em desc limit 1
  `;
  return l ?? null;
}

/** O container é do app do Coolify com esse código? ("uuid", "uuid-data" ou "nome-uuid") */
export const containerDoApp = (container: string | null | undefined, uuid: string) =>
  !!container && (container === uuid || container.startsWith(`${uuid}-`) || container.endsWith(`-${uuid}`));

/** Desligado de propósito pelo painel: some dos avisos até ligar de novo. */
export const desligadoDeProposito = (container: string | null | undefined, desligados: readonly string[] = []) =>
  desligados.some((u) => containerDoApp(container, u));

/** Anota (ou tira) um app como desligado de propósito. */
export async function marcarDesligado(uuid: string, desligado: boolean) {
  const s = sql();
  if (desligado) {
    await s`update vps set desligados = array_append(array_remove(desligados, ${uuid}), ${uuid}) where id = 1 and cardinality(desligados) < 50`;
  } else {
    await s`update vps set desligados = array_remove(desligados, ${uuid}) where id = 1`;
  }
}

export type Ponto = { t: string; cpu: number | null; ram: number | null };

/** Últimas 24 horas em blocos de 15 minutos (média de cada bloco). */
export async function historico(): Promise<Ponto[]> {
  const linhas = await sql()<{ t: Date; cpu: number | null; ram: number | null }[]>`
    select date_bin('15 minutes', recebido_em, timestamptz '2000-01-01') as t,
      round(avg((dados->'cpu'->>'uso')::numeric), 1)::float8 as cpu,
      round(avg(100 * (dados->'ram'->>'usada')::numeric / nullif((dados->'ram'->>'total')::numeric, 0)), 1)::float8 as ram
    from vps_leituras
    where recebido_em > now() - interval '24 hours'
    group by 1 order by 1
  `;
  return linhas.map((l) => ({ t: new Date(l.t).toISOString(), cpu: l.cpu, ram: l.ram }));
}

// ─── Dados de pagamento ────────────────────────────────────────────────────

export type Vps = {
  nome: string;
  provedor: string;
  plano: string;
  regiao: string;
  contratado_em: string | null;
  vence_em: string | null;
  valor_centavos: number | null;
  renovacao_centavos: number | null;
  frequencia: "mensal" | "anual";
  reembolso_ate: string | null;
  notas: string;
  atualizado_em: string;
};

export async function lerVps(): Promise<Vps | null> {
  const [v] = await sql()<Vps[]>`
    select nome, provedor, plano, regiao,
      to_char(contratado_em, 'YYYY-MM-DD') as contratado_em,
      to_char(vence_em, 'YYYY-MM-DD') as vence_em,
      valor_centavos, renovacao_centavos, frequencia,
      to_char(reembolso_ate, 'YYYY-MM-DD') as reembolso_ate,
      notas, atualizado_em
    from vps where id = 1
  `;
  return v ?? null;
}

const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD")
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));
const valorOpc = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform((v, ctx) => {
    if (v === null || v === undefined || v === "") return null;
    const c = paraCentavos(v);
    if (!Number.isFinite(c) || c < 0 || c > 1_000_000_000) {
      ctx.addIssue({ code: "custom", message: "Escreva o valor, por exemplo 108,99" });
      return z.NEVER;
    }
    return c;
  });

export const esquemaVps = z.object({
  nome: z.string().trim().min(1, "Dê um nome para a VPS").max(80),
  provedor: z.string().trim().max(60).default(""),
  plano: z.string().trim().max(60).default(""),
  regiao: z.string().trim().max(60).default(""),
  contratado_em: data,
  vence_em: data,
  valor: valorOpc,
  renovacao: valorOpc,
  frequencia: z.enum(["mensal", "anual"]).default("mensal"),
  reembolso_ate: data,
  notas: z.string().max(4000, "As anotações passaram de 4.000 letras").default(""),
});

export async function salvarVps(entrada: z.input<typeof esquemaVps>) {
  const v = esquemaVps.parse(entrada);
  await sql()`
    insert into vps (id, nome, provedor, plano, regiao, contratado_em, vence_em, valor_centavos, renovacao_centavos, frequencia, reembolso_ate, notas)
    values (1, ${v.nome}, ${v.provedor}, ${v.plano}, ${v.regiao}, ${v.contratado_em ?? null}, ${v.vence_em ?? null},
      ${v.valor}, ${v.renovacao}, ${v.frequencia}, ${v.reembolso_ate ?? null}, ${v.notas})
    on conflict (id) do update set
      nome = excluded.nome, provedor = excluded.provedor, plano = excluded.plano, regiao = excluded.regiao,
      contratado_em = excluded.contratado_em, vence_em = excluded.vence_em,
      valor_centavos = excluded.valor_centavos, renovacao_centavos = excluded.renovacao_centavos,
      frequencia = excluded.frequencia, reembolso_ate = excluded.reembolso_ate, notas = excluded.notas,
      atualizado_em = now()
  `;
}

/**
 * "Já paguei": o vencimento anda um mês (ou um ano) e, a partir daí, o valor
 * pago passa a ser o da renovação.
 */
export async function marcarPago() {
  await sql()`
    update vps set
      vence_em = vence_em + case when frequencia = 'anual' then interval '1 year' else interval '1 month' end,
      valor_centavos = coalesce(renovacao_centavos, valor_centavos),
      atualizado_em = now()
    where id = 1 and vence_em is not null
  `;
}

/** Dias até a data (AAAA-MM-DD), contando no fuso de Florianópolis. Negativo se já passou. */
export function diasAte(iso: string, hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })) {
  const [a, m, d] = iso.split("-").map(Number);
  const [ha, hm, hd] = hoje.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86_400_000);
}

/** Medidor calado há mais de 15 minutos. */
export const semNoticia = (recebidoEm: string | Date) => Date.now() - new Date(recebidoEm).getTime() > 15 * 60_000;

// ─── O que precisa de atenção ──────────────────────────────────────────────

/** Backup com mais de um dia e meio já é velho (eles rodam uma vez por dia). */
export const BACKUP_VELHO = 36 * 3600;

export type SituacaoSite = { tom: "ok" | "alerta" | "erro"; texto: string; motivo?: string };

export function situacaoSite(s: Site): SituacaoSite {
  if (s.status && s.status < 400) return { tom: "ok", texto: "No ar" };
  if (s.status && s.status < 500) return { tom: "alerta", texto: `Respondeu ${s.status}`, motivo: s.status === 404 ? "página não encontrada" : "recusou a visita" };
  if (s.status) return { tom: "erro", texto: "Fora do ar", motivo: `o servidor respondeu ${s.status}` };
  return { tom: "erro", texto: "Fora do ar", motivo: s.erro ?? undefined };
}

/** O erro do pg_dump em palavras simples. */
export function erroBanco(erro: string) {
  const e = erro.toLowerCase();
  if (e.includes("password authentication failed")) return "senha do banco errada";
  if (e.includes("does not exist")) return "esse banco não existe no endereço cadastrado";
  if (e.includes("could not translate host name") || e.includes("name or service not known")) return "endereço do banco não encontrado";
  if (e.includes("timeout") || e.includes("timed out") || e.includes("demorou")) return "o banco demorou demais para responder";
  if (e.includes("server version") || e.includes("version mismatch")) return "versão do Postgres diferente";
  if (e.includes("permission denied")) return "o usuário do banco não tem permissão para ler tudo";
  if (e.includes("connection refused")) return "o banco recusou a conexão";
  return erro;
}

export const hostDe = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/**
 * A partir de quanto cada medidor fica amarelo e vermelho. Hoje o processador
 * fica entre 1% e 4%: passar de 30% já é fora do normal e 70% é a VPS sofrendo
 * (num deploy ela sobe sozinha por alguns minutos). A memória precisa de folga
 * para os deploys, que usam 1 a 2 GB. O disco enche devagar com os backups.
 */
export const FAIXAS = {
  processador: { alerta: 30, erro: 70 },
  memoria: { alerta: 65, erro: 85 },
  disco: { alerta: 70, erro: 85 },
} as const;

export type Alerta = { tom: "alerta" | "erro"; texto: string };

/**
 * Tudo o que merece um olhar, a partir da última leitura: medidor calado,
 * disco ou memória no limite, proteção desligada, app parado, backup velho
 * ou com erro e site fora do ar.
 */
export function alertasVps(l: { recebido_em: string | Date; dados: Leitura; desligados?: string[] } | null, agora = Date.now()): Alerta[] {
  if (!l) return [];
  const a: Alerta[] = [];
  const d = l.dados;
  const segundos = Math.round((agora - new Date(l.recebido_em).getTime()) / 1000);
  if (segundos > 15 * 60) {
    a.push({ tom: "erro", texto: `O medidor não manda notícia há ${segundos < 7200 ? `${Math.round(segundos / 60)} min` : `${Math.round(segundos / 3600)} h`}. A VPS pode ter caído.` });
  }
  const disco = d.disco?.total ? (100 * d.disco.usado) / d.disco.total : null;
  if (disco !== null && disco >= FAIXAS.disco.erro) a.push({ tom: disco >= 95 ? "erro" : "alerta", texto: `O disco está ${Math.round(disco)}% cheio.` });
  const ram = d.ram?.total ? (100 * d.ram.usada) / d.ram.total : null;
  if (ram !== null && ram >= FAIXAS.memoria.erro) a.push({ tom: "alerta", texto: `A memória está ${Math.round(ram)}% usada.` });
  if (d.sistema?.reiniciar) a.push({ tom: "alerta", texto: "A VPS precisa reiniciar para terminar uma atualização." });
  const s = d.seguranca;
  if (s?.fail2ban === false) a.push({ tom: "erro", texto: "O fail2ban está desligado." });
  if (s?.ssh_senha) a.push({ tom: "erro", texto: "Dá para entrar na VPS com senha." });
  for (const app of d.apps ?? []) {
    if (app.projeto === "coolify" && app.estado !== "running") continue;
    if (app.estado !== "running" && desligadoDeProposito(app.container, l.desligados)) continue;
    if (app.estado !== "running") a.push({ tom: "erro", texto: `${app.nome} está parado.` });
    else if (app.saude === "doente") a.push({ tom: "erro", texto: `${app.nome} está com problema.` });
  }
  const b = d.backup;
  if (b && (!b.ultimo || d.medido_em - b.ultimo > BACKUP_VELHO)) {
    a.push({ tom: "alerta", texto: b.ultimo ? "O backup do Coolify tem mais de um dia." : "Não tem nenhum backup do Coolify na VPS." });
  }
  for (const banco of d.bancos ?? []) {
    if (!banco.ativo) continue;
    if (banco.erro) a.push({ tom: "erro", texto: `O backup do banco ${banco.nome} deu erro: ${erroBanco(banco.erro).replace(/\.$/, "")}.` });
    else if (banco.ultimo && d.medido_em - banco.ultimo > BACKUP_VELHO) a.push({ tom: "alerta", texto: `O backup do banco ${banco.nome} tem mais de um dia.` });
  }
  for (const site of d.sites ?? []) {
    const e = situacaoSite(site);
    if (e.tom !== "ok") a.push({ tom: e.tom, texto: `${hostDe(site.url)}: ${e.texto.toLowerCase()}${e.motivo ? ` (${e.motivo})` : ""}.` });
  }
  return a;
}
