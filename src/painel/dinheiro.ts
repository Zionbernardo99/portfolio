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

/** Uma parcela: já entrou (pago_em) ou ainda vai entrar (vencimento). */
export type Parte = {
  id: string;
  valor_centavos: number;
  pago_em: string | null;
  vencimento: string | null;
  atrasada: boolean;
};

export type Recebimento = DoProjeto & {
  id: string;
  numero: number;
  descricao: string;
  pagador: string;
  valor_centavos: number;
  vencimento: string | null;
  /** Dia em que ficou quitado: marcado de uma vez ou quando as partes fecharam o total. */
  pago_em: string | null;
  /** Só a data marcada de uma vez (é o que aparece no formulário). */
  pago_marcado: string | null;
  partes: Parte[];
  /** Quanto já entrou: tudo, se quitado; senão, a soma das partes. */
  recebido_centavos: number;
  falta_centavos: number;
  /** Quanto do que falta já tem parcela marcada com data. */
  planejado_centavos: number;
  /** A próxima parcela que ainda vai entrar. */
  proxima: { valor_centavos: number; vencimento: string; atrasada: boolean } | null;
  /** Taxa do pagamento inteiro (ex.: Mercado Pago). */
  taxa_centavos: number;
  /** Quando a taxa foi dada em porcentagem. */
  taxa_pct: number | null;
  /** Taxa do que já entrou (proporcional, se entrou só uma parte). */
  taxa_paga_centavos: number;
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

/** "4,99%" vira porcentagem; "2,50" ou 2.5 vira valor fixo; vazio é sem taxa. */
export function lerTaxa(v: unknown): { centavos: number; pct: number | null } {
  if (v === null || v === undefined || v === "" || v === 0) return { centavos: 0, pct: null };
  if (typeof v === "string" && v.includes("%")) {
    const t = v.replace(/[%\s]/g, "").replace(",", ".");
    const pct = /^\d{1,2}(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
    if (!(pct > 0 && pct < 100)) return { centavos: NaN, pct: null };
    return { centavos: 0, pct };
  }
  return { centavos: paraCentavos(v), pct: null };
}

const taxa = z
  .union([z.string(), z.number(), z.null()])
  .transform(lerTaxa)
  .refine((t) => Number.isFinite(t.centavos) && t.centavos >= 0, "Taxa: escreva em reais (2,50) ou em porcentagem (4,99%)");

export const esquemaRecebimento = z.object({
  descricao: z.string().trim().min(1, "Diga do que é o pagamento").max(200),
  pagador: z.string().trim().max(80).optional(),
  valor,
  taxa: taxa.optional(),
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
  const lista = await lerRecebimentos(filtro);
  for (const r of lista)
    r.taxa_paga_centavos = r.valor_centavos ? Math.round((r.taxa_centavos * r.recebido_centavos) / r.valor_centavos) : 0;
  return lista;
}

async function lerRecebimentos(filtro: { projeto?: string | null; numero?: string | number }) {
  const s = sql();
  const pid = filtro.projeto ? await projetoId(filtro.projeto) : null;
  const k = filtro.numero !== undefined ? chaveSql(String(filtro.numero)) : null;
  return s<Recebimento[]>`
    with r as (
      select r.*, pt.partes, pt.soma, pt.planejado, pt.proxima, pt.parte_atrasada,
        coalesce(r.pago_em, case when pt.soma >= r.valor_centavos then pt.ultima end) as quitado_em
      from recebimentos r
      cross join lateral (
        select coalesce(sum(x.valor_centavos) filter (where x.pago_em is not null), 0)::int as soma,
          coalesce(sum(x.valor_centavos) filter (where x.pago_em is null), 0)::int as planejado,
          max(x.pago_em) as ultima,
          bool_or(x.pago_em is null and x.vencimento < ${hojeSql(s)}) as parte_atrasada,
          (array_agg(json_build_object('valor_centavos', x.valor_centavos::int, 'vencimento', to_char(x.vencimento, 'YYYY-MM-DD'),
            'atrasada', x.vencimento < ${hojeSql(s)}) order by x.vencimento) filter (where x.pago_em is null))[1] as proxima,
          coalesce(json_agg(json_build_object('id', x.id, 'valor_centavos', x.valor_centavos::int,
            'pago_em', to_char(x.pago_em, 'YYYY-MM-DD'), 'vencimento', to_char(x.vencimento, 'YYYY-MM-DD'),
            'atrasada', x.pago_em is null and x.vencimento < ${hojeSql(s)})
            order by coalesce(x.pago_em, x.vencimento), x.criado_em) filter (where x.id is not null), '[]') as partes
        from recebimento_partes x where x.recebimento_id = r.id
      ) pt
    )
    select r.id, r.numero::int as numero, r.projeto_id, ${doProjeto(s)}, r.descricao, r.pagador,
      r.valor_centavos::int as valor_centavos, to_char(r.vencimento, 'YYYY-MM-DD') as vencimento,
      to_char(r.quitado_em, 'YYYY-MM-DD') as pago_em, to_char(r.pago_em, 'YYYY-MM-DD') as pago_marcado,
      r.partes,
      (case when r.quitado_em is not null then r.valor_centavos else r.soma end)::int as recebido_centavos,
      (case when r.quitado_em is not null then 0 else r.valor_centavos - r.soma end)::int as falta_centavos,
      (case when r.quitado_em is not null then 0 else r.planejado end)::int as planejado_centavos,
      case when r.quitado_em is null then r.proxima end as proxima,
      (case when r.taxa_pct is not null then round(r.valor_centavos * r.taxa_pct / 100) else r.taxa_centavos end)::int as taxa_centavos,
      r.taxa_pct::float8 as taxa_pct,
      (r.quitado_em is null and (r.vencimento < ${hojeSql(s)} or coalesce(r.parte_atrasada, false))) as atrasado,
      r.criado_por, r.criado_em
    from r left join projetos p on p.id = r.projeto_id
    where (${pid}::uuid is null or r.projeto_id = ${pid})
      and (${k === null} or r.numero = ${k?.numero ?? 0} or r.id::text = ${k?.id ?? ""})
    order by r.quitado_em desc nulls first, r.vencimento nulls last, r.numero desc`;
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
  /** Taxas que as plataformas já descontaram do que entrou. */
  taxas: number;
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
        taxas: 0,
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
    l.recebido += r.recebido_centavos;
    l.a_receber += r.falta_centavos;
    l.taxas += r.taxa_paga_centavos;
    if (r.pago_em) l.pagaram++;
    else l.faltam++;
  }
  const soma = (k: keyof Pick<LinhaProjeto, "recebido" | "a_receber" | "taxas" | "gasto_total" | "gasto_mensal">) =>
    [...linhas.values()].reduce((t, l) => t + l[k], 0);
  const totais = {
    recebido: soma("recebido"),
    a_receber: soma("a_receber"),
    taxas: soma("taxas"),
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
  if (d.taxa && d.taxa.centavos >= d.valor) throw new Error("A taxa não pode ser maior que o valor.");
  const s = sql();
  const [r] = await s<{ id: string }[]>`
    insert into recebimentos ${s({
      projeto_id: await projetoId(projeto),
      descricao: d.descricao,
      pagador: d.pagador ?? "",
      valor_centavos: d.valor,
      taxa_centavos: d.taxa?.centavos ?? 0,
      taxa_pct: d.taxa?.pct ?? null,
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
  if (d.valor !== undefined) {
    const partes = atual.partes.reduce((t, x) => t + x.valor_centavos, 0);
    if (d.valor < partes) throw new Error(`O total não pode ser menor que a soma das parcelas (${emReais(partes)}).`);
    campos.valor_centavos = d.valor;
  }
  if (d.taxa !== undefined) {
    campos.taxa_centavos = d.taxa.centavos;
    campos.taxa_pct = d.taxa.pct;
  }
  const total = d.valor ?? atual.valor_centavos;
  const fixa = d.taxa ? d.taxa.centavos : atual.taxa_pct === null ? atual.taxa_centavos : 0;
  if (fixa >= total && fixa > 0) throw new Error("A taxa não pode ser maior que o valor.");
  if (d.vencimento !== undefined) campos.vencimento = d.vencimento;
  if (d.pago_em !== undefined) campos.pago_em = d.pago_em;
  if (projeto !== undefined) campos.projeto_id = await projetoId(projeto);
  if (Object.keys(campos).length) await sql()`update recebimentos set ${sql()(campos)} where id = ${atual.id}`;
  return umRecebimento(atual.id);
}

const emReais = (c: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(c / 100);

/**
 * Recebeu tudo hoje. Com parcelas: as que faltavam entram hoje e, se ainda
 * sobrar valor sem parcela, entra uma última com o resto. Desfazer só tira a
 * marcação de "pagou tudo"; parcelas se desfazem uma a uma.
 */
export async function marcarRecebido(chave: string | number, recebido: boolean) {
  const atual = await umRecebimento(chave);
  const s = sql();
  if (recebido && atual.partes.length && atual.falta_centavos > 0) {
    await s`update recebimento_partes set pago_em = ${hojeSql(s)} where recebimento_id = ${atual.id} and pago_em is null`;
    const resto = atual.falta_centavos - atual.planejado_centavos;
    if (resto > 0) await registrarParte(atual.id, { valor: resto / 100 }, "zion");
  } else {
    await s`update recebimentos set pago_em = case when ${recebido} then ${hojeSql(s)} end where id = ${atual.id}`;
  }
  return umRecebimento(atual.id);
}

export const esquemaParte = z.object({
  valor,
  /** Já entrou neste dia. */
  pago_em: dataOpc,
  /** Vai entrar neste dia (parcela futura). */
  vencimento: dataOpc,
  /** Repete todo mês, a partir do vencimento. */
  vezes: z.coerce.number().int().min(1).max(24).optional(),
});

/**
 * Anota parcelas. Com pago_em, já entrou; com vencimento, vai entrar (e com
 * vezes, repete todo mês). Sem nenhuma data, entrou hoje.
 */
export async function registrarParte(chave: string | number, entrada: z.input<typeof esquemaParte>, autor: Autor) {
  const atual = await umRecebimento(chave);
  const d = esquemaParte.parse(entrada);
  if (atual.pago_em) throw new Error(`O #${atual.numero} já está todo pago.`);
  const vezes = d.pago_em || !d.vencimento ? 1 : (d.vezes ?? 1);
  const livre = atual.falta_centavos - atual.planejado_centavos;
  if (d.valor * vezes > livre) {
    throw new Error(
      livre <= 0
        ? `O resto do #${atual.numero} já tem parcelas marcadas. Marque a parcela como recebida ou apague uma.`
        : `Passa do total: sem parcela marcada falta só ${emReais(livre)} do #${atual.numero}.`,
    );
  }
  const s = sql();
  if (d.pago_em || !d.vencimento) {
    await s`
      insert into recebimento_partes (recebimento_id, valor_centavos, pago_em, criado_por)
      values (${atual.id}, ${d.valor}, coalesce(${d.pago_em ?? null}::date, ${hojeSql(s)}), ${autor})`;
  } else {
    await s`
      insert into recebimento_partes (recebimento_id, valor_centavos, vencimento, criado_por)
      select ${atual.id}, ${d.valor}, (${d.vencimento}::date + make_interval(months => i))::date, ${autor}
      from generate_series(0, ${vezes - 1}::int) i`;
  }
  return umRecebimento(atual.id);
}

/** Parcela futura que entrou (no dia dado, ou hoje), ou desfazer isso. */
export async function marcarParte(id: string, recebida: boolean, dia?: string | null) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Parcela não encontrada.");
  if (dia && !/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data no formato AAAA-MM-DD");
  const s = sql();
  // Ao desfazer, a data em que entrou vira o vencimento, se não tinha.
  const [x] = await s<{ recebimento_id: string }[]>`
    update recebimento_partes set
      pago_em = case when ${recebida} then coalesce(${dia ?? null}::date, ${hojeSql(s)}) end,
      vencimento = case when ${recebida} then vencimento else coalesce(vencimento, pago_em) end
    where id = ${id} returning recebimento_id`;
  if (!x) throw new Error("Parcela não encontrada.");
  return umRecebimento(x.recebimento_id);
}

export async function excluirParte(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Parte não encontrada.");
  const [x] = await sql()<{ recebimento_id: string }[]>`
    delete from recebimento_partes where id = ${id} returning recebimento_id`;
  if (!x) throw new Error("Parte não encontrada.");
  return umRecebimento(x.recebimento_id);
}

export async function excluirRecebimento(chave: string | number) {
  const atual = await umRecebimento(chave);
  await sql()`delete from recebimentos where id = ${atual.id}`;
  return atual;
}

/** A conta de um projeto só: o que entrou, o que saiu e com o quê. */
export async function faturamentoDoProjeto(projeto: string) {
  const [gastos, recebimentos] = await Promise.all([listarGastos({ projeto }), listarRecebimentos({ projeto })]);
  const recebido = recebimentos.reduce((t, r) => t + r.recebido_centavos, 0);
  const a_receber = recebimentos.reduce((t, r) => t + r.falta_centavos, 0);
  const taxas = recebimentos.reduce((t, r) => t + r.taxa_paga_centavos, 0);
  const gasto_total = gastos.reduce((t, g) => t + g.total_centavos, 0);
  const gasto_mensal = gastos.reduce((t, g) => t + g.mensal_centavos, 0);
  return {
    gastos,
    recebimentos,
    totais: { recebido, a_receber, taxas, gasto_total, gasto_mensal, saldo: recebido - gasto_total - taxas },
  };
}

// ─── Mês a mês ─────────────────────────────────────────────────────────────

export type Mes = {
  /** Primeiro dia do mês, AAAA-MM-01. */
  mes: string;
  entrou: number;
  /** Gastos cobrados no mês mais as taxas do que entrou. */
  saiu: number;
  taxas: number;
};

/**
 * Quanto entrou e quanto saiu em cada mês, do mais antigo para o atual.
 * Entrou: cada parcela no dia em que caiu; o que foi marcado como pago de
 * uma vez entra no dia marcado. Saiu: cada cobrança do gasto (mensal todo
 * mês no dia do início, anual todo ano) até hoje, mais a taxa proporcional.
 */
export async function mesAMes(meses = 12): Promise<Mes[]> {
  const s = sql();
  const hoje = hojeSql(s);
  const linhas = await s<{ mes: string; entrou: number; gastos: number; taxas: number }[]>`
    with entradas as (
      select x.pago_em as dia, x.valor_centavos as valor, r.id as rid
      from recebimento_partes x join recebimentos r on r.id = x.recebimento_id
      where x.pago_em is not null
      union all
      -- Marcado como pago de uma vez: entra o que as parcelas ainda não cobriam.
      select r.pago_em, r.valor_centavos - coalesce((select sum(x.valor_centavos) from recebimento_partes x
        where x.recebimento_id = r.id and x.pago_em is not null), 0), r.id
      from recebimentos r where r.pago_em is not null
    ),
    e as (
      select date_trunc('month', en.dia)::date as mes, sum(en.valor)::bigint as entrou,
        sum(case when r.taxa_pct is not null then en.valor * r.taxa_pct / 100
          else r.taxa_centavos * en.valor::numeric / nullif(r.valor_centavos, 0) end)::bigint as taxas
      from entradas en join recebimentos r on r.id = en.rid
      where en.valor > 0
      group by 1
    ),
    g as (
      select g.*, least(coalesce(g.fim, ${hoje}), ${hoje}) as ate from gastos g
    ),
    cobrancas as (
      select (case g.frequencia when 'anual' then g.inicio + make_interval(years => k) else g.inicio + make_interval(months => k) end)::date as dia,
        g.valor_centavos as valor
      from g cross join lateral generate_series(0, (case
        when g.inicio > g.ate then 0
        when g.frequencia = 'unico' then 1
        when g.frequencia = 'mensal' then extract(year from age(g.ate, g.inicio)) * 12 + extract(month from age(g.ate, g.inicio)) + 1
        else extract(year from age(g.ate, g.inicio)) + 1 end)::int - 1) k
    ),
    c as (select date_trunc('month', dia)::date as mes, sum(valor)::bigint as gastos from cobrancas group by 1),
    meses as (
      select generate_series(date_trunc('month', ${hoje}) - make_interval(months => ${meses - 1}), date_trunc('month', ${hoje}), interval '1 month')::date as mes
    )
    select to_char(m.mes, 'YYYY-MM-DD') as mes, coalesce(e.entrou, 0)::int as entrou, coalesce(c.gastos, 0)::int as gastos, coalesce(e.taxas, 0)::int as taxas
    from meses m left join e on e.mes = m.mes left join c on c.mes = m.mes
    order by m.mes`;
  return linhas.map((l) => ({ mes: l.mes, entrou: l.entrou, taxas: l.taxas, saiu: l.gastos + l.taxas }));
}

// ─── Próximos vencimentos ──────────────────────────────────────────────────

export type Vencimento = DoProjeto & {
  tipo: "receber" | "pagar";
  /** Texto do que é (descrição do gasto ou do pagamento). */
  descricao: string;
  /** Quem paga (só no que vai receber). */
  pagador: string;
  dia: string;
  valor_centavos: number;
  /** Já passou do dia e ainda não entrou. */
  atrasado: boolean;
  /** Número do gasto ou do recebimento. */
  numero: number;
  frequencia: Frequencia | null;
  /** Parcela 2 de 5 etc. */
  parcela: string | null;
};

/**
 * O que vence nos próximos dias: parcelas e pagamentos que vão entrar (e os
 * atrasados), e a próxima cobrança de cada gasto que se repete.
 */
export async function proximosVencimentos(dias = 30): Promise<Vencimento[]> {
  const s = sql();
  const hoje = hojeSql(s);
  const [receber, pagar] = await Promise.all([
    s<Vencimento[]>`
      select 'receber' as tipo, r.numero::int as numero, r.projeto_id, ${doProjeto(s)}, r.descricao, r.pagador,
        to_char(x.vencimento, 'YYYY-MM-DD') as dia, x.valor_centavos::int as valor_centavos, x.vencimento < ${hoje} as atrasado,
        null as frequencia,
        (select count(*) from recebimento_partes y where y.recebimento_id = r.id and coalesce(y.vencimento, y.pago_em) <= x.vencimento)
          || ' de ' || (select count(*) from recebimento_partes y where y.recebimento_id = r.id) as parcela
      from recebimento_partes x
      join recebimentos r on r.id = x.recebimento_id
      left join projetos p on p.id = r.projeto_id
      where x.pago_em is null and r.pago_em is null and x.vencimento <= ${hoje} + ${dias}::int
      union all
      select 'receber', r.numero::int, r.projeto_id, ${doProjeto(s)}, r.descricao, r.pagador,
        to_char(r.vencimento, 'YYYY-MM-DD'),
        (r.valor_centavos - coalesce((select sum(y.valor_centavos) from recebimento_partes y where y.recebimento_id = r.id), 0))::int,
        r.vencimento < ${hoje}, null, null
      from recebimentos r left join projetos p on p.id = r.projeto_id
      where r.pago_em is null and r.vencimento is not null and r.vencimento <= ${hoje} + ${dias}::int
        and r.valor_centavos > coalesce((select sum(y.valor_centavos) from recebimento_partes y where y.recebimento_id = r.id), 0)`,
    s<Vencimento[]>`
      select 'pagar' as tipo, g.numero::int as numero, g.projeto_id, ${doProjeto(s)}, g.descricao, '' as pagador,
        to_char(n.dia, 'YYYY-MM-DD') as dia, g.valor_centavos::int as valor_centavos, false as atrasado,
        g.frequencia, null as parcela
      from gastos g
      left join projetos p on p.id = g.projeto_id
      cross join lateral (
        select min(d)::date as dia from generate_series(0, 400) k,
          lateral (select case g.frequencia when 'anual' then g.inicio + make_interval(years => k)
            else g.inicio + make_interval(months => k) end as d) dd
        where d >= ${hoje}
      ) n
      where g.frequencia <> 'unico' and n.dia <= ${hoje} + ${dias}::int and (g.fim is null or n.dia <= g.fim)`,
  ]);
  // Recebimento cujo vencimento fica dentro de um que já tem parcela: a linha
  // com o resto só aparece quando tem valor e não duplica parcela.
  return [...receber.filter((v) => v.valor_centavos > 0), ...pagar].sort(
    (a, b) => (a.atrasado === b.atrasado ? a.dia.localeCompare(b.dia) : a.atrasado ? -1 : 1) || b.valor_centavos - a.valor_centavos,
  );
}
