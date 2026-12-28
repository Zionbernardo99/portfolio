import "server-only";
import { z } from "zod";
import { sql } from "./db";
import { acharProjeto, hojeSql, type Autor } from "./dados";

/**
 * Faturamento: gastos de cada projeto e o dinheiro que entrou (ou falta
 * entrar). Tudo em centavos. Sem projeto = geral, como a VPS que serve todos.
 */

export const FREQUENCIAS = ["unico", "mensal", "anual"] as const;
export type Frequencia = (typeof FREQUENCIAS)[number];

type DoProjeto = {
  projeto_id: string | null;
  projeto_nome: string | null;
  projeto_slug: string | null;
  projeto_logo: string | null;
  projeto_cores: string[] | null;
  projeto_situacao: string | null;
};

export type Gasto = DoProjeto & {
  id: string;
  numero: number;
  descricao: string;
  valor_centavos: number;
  frequencia: Frequencia;
  inicio: string;
  fim: string | null;
  /** Quantas vezes já foi cobrado até hoje. */
  vezes: number;
  /** Quanto já saiu até hoje. */
  total_centavos: number;
  /** Quanto pesa por mês agora (0 se encerrado ou se é de uma vez). */
  mensal_centavos: number;
  ativo: boolean;
  criado_por: Autor;
  criado_em: Date;
};

export type Recebimento = DoProjeto & {
  id: string;
  numero: number;
  descricao: string;
  pagador: string;
  valor_centavos: number;
  vencimento: string | null;
  pago_em: string | null;
  atrasado: boolean;
  criado_por: Autor;
  criado_em: Date;
};

// ─── Validação ─────────────────────────────────────────────────────────────

/** "1.234,56", "1234.56", "R$ 80" ou 80 viram centavos. */
export function paraCentavos(v: unknown) {
  if (typeof v === "number") return Math.round(v * 100);
  if (typeof v !== "string") return NaN;
  let t = v.replace(/r\$|\s/gi, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}

const valor = z
  .union([z.string(), z.number()])
  .transform(paraCentavos)
  .refine((c) => Number.isFinite(c) && c >= 1, "Escreva o valor, por exemplo 49,90")
  .refine((c) => c <= 1_000_000_000, "Valor alto demais");
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");
const dataOpc = data.nullable().optional().or(z.literal("").transform(() => null));

export const esquemaGasto = z.object({
  descricao: z.string().trim().min(1, "Diga o que é o gasto").max(200),
  valor,
  frequencia: z.enum(FREQUENCIAS),
  inicio: data,
  fim: dataOpc,
});

export const esquemaRecebimento = z.object({
  descricao: z.string().trim().min(1, "Diga do que é o pagamento").max(200),
  pagador: z.string().trim().max(80).optional(),
  valor,
  vencimento: dataOpc,
  pago_em: dataOpc,
});

async function projetoId(projeto: string | null | undefined) {
  if (!projeto) return null;
  const p = await acharProjeto(projeto);
  if (!p) throw new Error(`Projeto "${projeto}" não encontrado.`);
  if (p.tipo === "trabalho") throw new Error("Projeto do trabalho não entra no faturamento: o dinheiro dele é da empresa.");
  return p.id;
}

const chaveSql = (k: string) => {
  const t = k.replace(/^#/, "").trim();
  return { numero: /^\d+$/.test(t) ? Number(t) : 0, id: /^[0-9a-f-]{36}$/i.test(t) ? t : null };
};

// ─── Leitura ───────────────────────────────────────────────────────────────

const doProjeto = (s: ReturnType<typeof sql>) => s`
  p.nome as projeto_nome, p.slug as projeto_slug, p.logo as projeto_logo, p.cores as projeto_cores, p.situacao as projeto_situacao`;

export async function listarGastos(filtro: { projeto?: string | null; numero?: string | number } = {}) {
  const s = sql();
  const hoje = hojeSql(s);
  const pid = filtro.projeto ? await projetoId(filtro.projeto) : null;
  const k = filtro.numero !== undefined ? chaveSql(String(filtro.numero)) : null;
  return s<Gasto[]>`
    with g as (
      select g.*, least(coalesce(g.fim, ${hoje}), ${hoje}) as ate,
        g.inicio <= ${hoje} and (g.fim is null or g.fim > ${hoje}) as ativo_hoje
      from gastos g
    )
    select g.id, g.numero::int as numero, g.projeto_id, ${doProjeto(s)}, g.descricao, g.valor_centavos::int as valor_centavos,
      g.frequencia, to_char(g.inicio, 'YYYY-MM-DD') as inicio, to_char(g.fim, 'YYYY-MM-DD') as fim,
      v.vezes, (v.vezes * g.valor_centavos)::int as total_centavos,
      (case when not g.ativo_hoje then 0 when g.frequencia = 'mensal' then g.valor_centavos
        when g.frequencia = 'anual' then round(g.valor_centavos / 12.0) else 0 end)::int as mensal_centavos,
      (g.ativo_hoje and g.frequencia <> 'unico') as ativo,
      g.criado_por, g.criado_em
    from g
    left join projetos p on p.id = g.projeto_id
    cross join lateral (select (case
      when g.inicio > g.ate then 0
      when g.frequencia = 'unico' then 1
      when g.frequencia = 'mensal' then extract(year from age(g.ate, g.inicio)) * 12 + extract(month from age(g.ate, g.inicio)) + 1
      else extract(year from age(g.ate, g.inicio)) + 1 end)::int as vezes) v
    where (${pid}::uuid is null or g.projeto_id = ${pid})
      and (${k === null} or g.numero = ${k?.numero ?? 0} or g.id::text = ${k?.id ?? ""})
    order by (g.ativo_hoje and g.frequencia <> 'unico') desc, g.valor_centavos desc, g.numero desc`;
}

export async function listarRecebimentos(filtro: { projeto?: string | null; numero?: string | number } = {}) {
  const s = sql();
  const pid = filtro.projeto ? await projetoId(filtro.projeto) : null;
  const k = filtro.numero !== undefined ? chaveSql(String(filtro.numero)) : null;
  return s<Recebimento[]>`
    select r.id, r.numero::int as numero, r.projeto_id, ${doProjeto(s)}, r.descricao, r.pagador,
      r.valor_centavos::int as valor_centavos, to_char(r.vencimento, 'YYYY-MM-DD') as vencimento,
      to_char(r.pago_em, 'YYYY-MM-DD') as pago_em,
      (r.pago_em is null and r.vencimento < ${hojeSql(s)}) as atrasado,
      r.criado_por, r.criado_em
    from recebimentos r left join projetos p on p.id = r.projeto_id
    where (${pid}::uuid is null or r.projeto_id = ${pid})
      and (${k === null} or r.numero = ${k?.numero ?? 0} or r.id::text = ${k?.id ?? ""})
    order by r.pago_em desc nulls first, r.vencimento nulls last, r.numero desc`;
}

export type LinhaProjeto = {
  chave: string;
  nome: string;
  slug: string | null;
  logo: string | null;
  cores: string[] | null;
  situacao: string | null;
  recebido: number;
  a_receber: number;
  gasto_total: number;
  gasto_mensal: number;
  pagaram: number;
  faltam: number;
};

/** Junta tudo: os números do topo e a conta de cada projeto. */
export async function faturamento() {
  const [gastos, recebimentos] = await Promise.all([listarGastos(), listarRecebimentos()]);
  const linhas = new Map<string, LinhaProjeto>();
  const linha = (x: DoProjeto) => {
    const chave = x.projeto_id ?? "geral";
    let l = linhas.get(chave);
    if (!l) {
      l = {
        chave,
        nome: x.projeto_nome ?? "Geral",
        slug: x.projeto_slug,
        logo: x.projeto_logo,
        cores: x.projeto_cores,
        situacao: x.projeto_situacao,
        recebido: 0,
        a_receber: 0,
        gasto_total: 0,
        gasto_mensal: 0,
        pagaram: 0,
        faltam: 0,
      };
      linhas.set(chave, l);
    }
    return l;
  };
  for (const g of gastos) {
    const l = linha(g);
    l.gasto_total += g.total_centavos;
    l.gasto_mensal += g.mensal_centavos;
  }
  for (const r of recebimentos) {
    const l = linha(r);
    if (r.pago_em) {
      l.recebido += r.valor_centavos;
      l.pagaram++;
    } else {
      l.a_receber += r.valor_centavos;
      l.faltam++;
    }
  }
  const soma = (k: keyof Pick<LinhaProjeto, "recebido" | "a_receber" | "gasto_total" | "gasto_mensal">) =>
    [...linhas.values()].reduce((t, l) => t + l[k], 0);
  const totais = {
    recebido: soma("recebido"),
    a_receber: soma("a_receber"),
    gasto_total: soma("gasto_total"),
    gasto_mensal: soma("gasto_mensal"),
    atrasados: recebimentos.filter((r) => r.atrasado).length,
  };
  const porProjeto = [...linhas.values()].sort(
    (a, b) => b.recebido + b.a_receber - (a.recebido + a.a_receber) || b.gasto_total - a.gasto_total,
  );
  return { totais, porProjeto, gastos, recebimentos };
}

// ─── Escrita ───────────────────────────────────────────────────────────────

async function umGasto(chave: string | number) {
  const [g] = await listarGastos({ numero: chave });
  if (!g) throw new Error(`Gasto ${chave} não encontrado.`);
  return g;
}

async function umRecebimento(chave: string | number) {
  const [r] = await listarRecebimentos({ numero: chave });
  if (!r) throw new Error(`Recebimento ${chave} não encontrado.`);
  return r;
}

export async function criarGasto(projeto: string | null | undefined, entrada: z.input<typeof esquemaGasto>, autor: Autor) {
  const d = esquemaGasto.parse(entrada);
  if (d.frequencia === "unico") d.fim = null;
  if (d.fim && d.fim < d.inicio) throw new Error("O fim não pode vir antes do início.");
  const s = sql();
  const [g] = await s<{ id: string }[]>`
    insert into gastos ${s({
      projeto_id: await projetoId(projeto),
      descricao: d.descricao,
      valor_centavos: d.valor,
      frequencia: d.frequencia,
      inicio: d.inicio,
      fim: d.fim ?? null,
      criado_por: autor,
    })}
    returning id`;
  return umGasto(g.id);
}

export async function atualizarGasto(
  chave: string | number,
  entrada: Partial<z.input<typeof esquemaGasto>> & { projeto?: string | null },
) {
  const atual = await umGasto(chave);
  const { projeto, ...resto } = entrada;
  const d = esquemaGasto.partial().parse(resto);
  const campos: Record<string, unknown> = {};
  if (d.descricao !== undefined) campos.descricao = d.descricao;
  if (d.valor !== undefined) campos.valor_centavos = d.valor;
  if (d.frequencia !== undefined) campos.frequencia = d.frequencia;
  if (d.inicio !== undefined) campos.inicio = d.inicio;
  if (d.fim !== undefined) campos.fim = d.fim;
  if ((d.frequencia ?? atual.frequencia) === "unico") campos.fim = null;
  if (projeto !== undefined) campos.projeto_id = await projetoId(projeto);
  const inicio = (campos.inicio as string | undefined) ?? atual.inicio;
  const fim = campos.fim !== undefined ? (campos.fim as string | null) : atual.fim;
  if (fim && fim < inicio) throw new Error("O fim não pode vir antes do início.");
  if (Object.keys(campos).length) await sql()`update gastos set ${sql()(campos)} where id = ${atual.id}`;
  return umGasto(atual.id);
}

export async function excluirGasto(chave: string | number) {
  const atual = await umGasto(chave);
  await sql()`delete from gastos where id = ${atual.id}`;
  return atual;
}

export async function criarRecebimento(
  projeto: string | null | undefined,
  entrada: z.input<typeof esquemaRecebimento>,
  autor: Autor,
) {
  const d = esquemaRecebimento.parse(entrada);
  const s = sql();
  const [r] = await s<{ id: string }[]>`
    insert into recebimentos ${s({
      projeto_id: await projetoId(projeto),
      descricao: d.descricao,
      pagador: d.pagador ?? "",
      valor_centavos: d.valor,
      vencimento: d.vencimento ?? null,
      pago_em: d.pago_em ?? null,
      criado_por: autor,
    })}
    returning id`;
  return umRecebimento(r.id);
}

export async function atualizarRecebimento(
  chave: string | number,
  entrada: Partial<z.input<typeof esquemaRecebimento>> & { projeto?: string | null },
) {
  const atual = await umRecebimento(chave);
  const { projeto, ...resto } = entrada;
  const d = esquemaRecebimento.partial().parse(resto);
  const campos: Record<string, unknown> = {};
  if (d.descricao !== undefined) campos.descricao = d.descricao;
  if (d.pagador !== undefined) campos.pagador = d.pagador;
  if (d.valor !== undefined) campos.valor_centavos = d.valor;
  if (d.vencimento !== undefined) campos.vencimento = d.vencimento;
  if (d.pago_em !== undefined) campos.pago_em = d.pago_em;
  if (projeto !== undefined) campos.projeto_id = await projetoId(projeto);
  if (Object.keys(campos).length) await sql()`update recebimentos set ${sql()(campos)} where id = ${atual.id}`;
  return umRecebimento(atual.id);
}

export async function marcarRecebido(chave: string | number, recebido: boolean) {
  const atual = await umRecebimento(chave);
  const s = sql();
  await s`update recebimentos set pago_em = case when ${recebido} then ${hojeSql(s)} end where id = ${atual.id}`;
  return umRecebimento(atual.id);
}

export async function excluirRecebimento(chave: string | number) {
  const atual = await umRecebimento(chave);
  await sql()`delete from recebimentos where id = ${atual.id}`;
  return atual;
}
