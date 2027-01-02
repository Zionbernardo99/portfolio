import "server-only";
import { z } from "zod";
import { sql } from "./db";

/**
 * Tudo que lê ou grava no banco do painel passa por aqui: as telas e o
 * conector do Claude usam as mesmas funções, com as mesmas validações.
 */

export type Autor = "zion" | "claude";

export const SITUACOES = ["ideia", "em_andamento", "pausado", "no_ar", "entregue", "arquivado"] as const;
export const TIPOS = ["pessoal", "cliente", "trabalho", "estudo"] as const;
export const SITUACOES_TAREFA = ["a_fazer", "fazendo", "feita", "cancelada"] as const;
export const PRIORIDADES = ["baixa", "normal", "alta"] as const;
export const SITUACOES_IDEIA = ["nova", "pensando", "virou_projeto", "descartada"] as const;
export const PROVEDORES = ["github", "vercel", "netlify", "cloudflare", "supabase", "neon"] as const;

export type Provedor = (typeof PROVEDORES)[number];

export const rotulos = {
  situacao: {
    ideia: "Ideia",
    em_andamento: "Em andamento",
    pausado: "Parado",
    no_ar: "No ar",
    entregue: "Entregue",
    arquivado: "Arquivado",
  },
  tipo: { pessoal: "Pessoal", cliente: "Cliente", trabalho: "Trabalho", estudo: "Estudo" },
  tarefa: { a_fazer: "A fazer", fazendo: "Fazendo", feita: "Feita", cancelada: "Cancelada" },
  prioridade: { baixa: "Baixa", normal: "Normal", alta: "Alta" },
  ideia: { nova: "Nova", pensando: "Pensando", virou_projeto: "Virou projeto", descartada: "Descartada" },
  autor: { zion: "Zion", claude: "Claude" },
} as const;

// ─── Tipos que saem do banco ───────────────────────────────────────────────

export type Link = { rotulo: string; url: string };

export type Projeto = {
  id: string;
  slug: string;
  nome: string;
  resumo: string;
  descricao: string;
  funcionalidades: string[];
  situacao: (typeof SITUACOES)[number];
  progresso: number;
  proximo_passo: string;
  tipo: (typeof TIPOS)[number];
  cliente: string;
  logo: string;
  cores: string[];
  site_url: string;
  links: Link[];
  tecnologias: string[];
  portfolio: boolean;
  portfolio_ordem: number;
  destaque: boolean;
  categoria: string;
  ano: string;
  capa: string;
  imagens: string[];
  criado_por: Autor;
  criado_em: Date;
  atualizado_em: Date;
};

export type ProjetoResumo = Projeto & {
  tarefas_abertas: number;
  tarefas_atrasadas: number;
  tarefas_feitas: number;
  vinculos: Vinculo[];
};

export type Tarefa = {
  id: string;
  numero: number;
  projeto_id: string | null;
  projeto_nome: string | null;
  projeto_slug: string | null;
  projeto_logo: string | null;
  titulo: string;
  detalhe: string;
  situacao: (typeof SITUACOES_TAREFA)[number];
  prioridade: (typeof PRIORIDADES)[number];
  prazo: string | null;
  criada_por: Autor;
  feita_por: Autor | null;
  feita_em: Date | null;
  criado_em: Date;
  atualizado_em: Date;
};

export type Ideia = {
  id: string;
  numero: number;
  titulo: string;
  detalhe: string;
  situacao: (typeof SITUACOES_IDEIA)[number];
  projeto_id: string | null;
  projeto_nome: string | null;
  projeto_slug: string | null;
  criada_por: Autor;
  criado_em: Date;
  atualizado_em: Date;
};

export type Vinculo = { id: string; projeto_id: string; provedor: Provedor; recurso_id: string; nome: string };

export type Resumo = { id: string; semana: string; texto: string; criado_por: Autor; criado_em: Date; atualizado_em: Date };

// ─── Validação (a mesma para as telas e para o Claude) ─────────────────────

const texto = (max: number) => z.string().trim().max(max);
const url = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v) || /^\/[\w\-./]*$/.test(v), "Endereço inválido");
const lista = (max: number, tam: number) =>
  z
    .array(z.string().trim().min(1).max(tam))
    .max(max)
    .transform((a) => a.filter(Boolean));

export const esquemaProjeto = z.object({
  nome: texto(80).min(1, "Dê um nome"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífen")
    .optional(),
  resumo: texto(300).optional(),
  descricao: texto(6000).optional(),
  funcionalidades: lista(40, 400).optional(),
  situacao: z.enum(SITUACOES).optional(),
  progresso: z.coerce.number().int().min(0).max(100).optional(),
  proximo_passo: texto(400).optional(),
  tipo: z.enum(TIPOS).optional(),
  cliente: texto(80).optional(),
  logo: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^si:[a-z0-9]+$/.test(v) || /^https:\/\/\S+$/i.test(v) || /^\/[\w\-./]+$/.test(v), "Logo inválida")
    .optional(),
  cores: z
    .array(z.string().trim().regex(/^#[0-9a-f]{6}$/i, "Cor no formato #rrggbb"))
    .max(3)
    .optional(),
  site_url: url.optional(),
  links: z
    .array(z.object({ rotulo: texto(60).min(1), url: z.string().trim().max(500).regex(/^https?:\/\/\S+$/i, "Link precisa começar com https://") }))
    .max(20)
    .optional(),
  tecnologias: lista(40, 60).optional(),
  portfolio: z.boolean().optional(),
  portfolio_ordem: z.coerce.number().int().min(0).max(10000).optional(),
  destaque: z.boolean().optional(),
  categoria: texto(40).optional(),
  ano: texto(20).optional(),
  capa: url.optional(),
  imagens: z.array(url).max(30).optional(),
});
export type EntradaProjeto = z.infer<typeof esquemaProjeto>;

export const esquemaTarefa = z.object({
  titulo: texto(200).min(1, "Escreva a tarefa"),
  detalhe: texto(4000).optional(),
  situacao: z.enum(SITUACOES_TAREFA).optional(),
  prioridade: z.enum(PRIORIDADES).optional(),
  prazo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
});

export const esquemaIdeia = z.object({
  titulo: texto(200).min(1, "Escreva a ideia"),
  detalhe: texto(4000).optional(),
  situacao: z.enum(SITUACOES_IDEIA).optional(),
});

export function slugDe(nome: string) {
  return (
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "projeto"
  );
}

// ─── Projetos ──────────────────────────────────────────────────────────────

const colunasTarefa = (s: ReturnType<typeof sql>) => s`
  t.id, t.numero::int as numero, t.projeto_id, p.nome as projeto_nome, p.slug as projeto_slug, p.logo as projeto_logo,
  t.titulo, t.detalhe, t.situacao, t.prioridade, to_char(t.prazo, 'YYYY-MM-DD') as prazo,
  t.criada_por, t.feita_por, t.feita_em, t.criado_em, t.atualizado_em`;

/** Data de hoje no fuso de Florianópolis. */
export const hojeSql = (s: ReturnType<typeof sql>) => s`(now() at time zone 'America/Sao_Paulo')::date`;

export async function listarProjetos(filtro: { situacao?: string; busca?: string; incluirArquivados?: boolean } = {}) {
  const s = sql();
  const linhas = await s<ProjetoResumo[]>`
    select p.*,
      (select count(*)::int from tarefas t where t.projeto_id = p.id and t.situacao in ('a_fazer','fazendo')) as tarefas_abertas,
      (select count(*)::int from tarefas t where t.projeto_id = p.id and t.situacao in ('a_fazer','fazendo') and t.prazo < ${hojeSql(s)}) as tarefas_atrasadas,
      (select count(*)::int from tarefas t where t.projeto_id = p.id and t.situacao = 'feita') as tarefas_feitas,
      coalesce((select json_agg(json_build_object('id', v.id, 'projeto_id', v.projeto_id, 'provedor', v.provedor, 'recurso_id', v.recurso_id, 'nome', v.nome) order by v.provedor)
        from vinculos v where v.projeto_id = p.id), '[]') as vinculos
    from projetos p
    where (${filtro.situacao ?? null}::text is null or p.situacao = ${filtro.situacao ?? null})
      and (${filtro.incluirArquivados ?? false} or p.situacao <> 'arquivado' or ${filtro.situacao ?? null}::text = 'arquivado')
      and (${filtro.busca ?? null}::text is null or p.nome ilike ${"%" + (filtro.busca ?? "") + "%"} or p.slug ilike ${"%" + (filtro.busca ?? "") + "%"})
    order by
      case p.situacao when 'em_andamento' then 0 when 'pausado' then 1 when 'ideia' then 2 when 'no_ar' then 3 when 'entregue' then 4 else 5 end,
      p.atualizado_em desc`;
  return linhas;
}

/** Aceita o slug, o nome exato ou o id. */
export async function acharProjeto(chave: string) {
  const s = sql();
  const k = chave.trim();
  const [p] = await s<Projeto[]>`
    select * from projetos
    where slug = ${k.toLowerCase()} or lower(nome) = lower(${k})
      or (${/^[0-9a-f-]{36}$/i.test(k)} and id::text = ${k})
    limit 1`;
  return p ?? null;
}

export async function detalheProjeto(chave: string) {
  const projeto = await acharProjeto(chave);
  if (!projeto) return null;
  const s = sql();
  const [tarefas, vinculos, ideias] = await Promise.all([
    s<Tarefa[]>`select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
      where t.projeto_id = ${projeto.id}
      order by case t.situacao when 'fazendo' then 0 when 'a_fazer' then 1 when 'feita' then 2 else 3 end,
        case t.prioridade when 'alta' then 0 when 'normal' then 1 else 2 end, t.prazo nulls last, coalesce(t.feita_em, t.criado_em) desc`,
    s<Vinculo[]>`select id, projeto_id, provedor, recurso_id, nome from vinculos where projeto_id = ${projeto.id} order by provedor, nome`,
    s<Ideia[]>`select i.*, i.numero::int as numero, null as projeto_nome, null as projeto_slug from ideias i where i.projeto_id = ${projeto.id} order by i.criado_em desc`,
  ]);
  return { projeto, tarefas, vinculos, ideias };
}

export async function criarProjeto(entrada: EntradaProjeto, autor: Autor) {
  const d = esquemaProjeto.parse(entrada);
  const s = sql();
  let slug = d.slug || slugDe(d.nome);
  const [existe] = await s`select 1 from projetos where slug = ${slug}`;
  if (existe) slug = `${slug.slice(0, 54)}-${Math.random().toString(36).slice(2, 6)}`;
  const [p] = await s<Projeto[]>`
    insert into projetos ${s({
      slug,
      nome: d.nome,
      resumo: d.resumo ?? "",
      descricao: d.descricao ?? "",
      funcionalidades: d.funcionalidades ?? [],
      situacao: d.situacao ?? "em_andamento",
      progresso: d.progresso ?? 0,
      proximo_passo: d.proximo_passo ?? "",
      tipo: d.tipo ?? "pessoal",
      cliente: d.cliente ?? "",
      logo: d.logo ?? "",
      cores: d.cores ?? [],
      site_url: d.site_url ?? "",
      links: s.json(d.links ?? []),
      tecnologias: d.tecnologias ?? [],
      portfolio: d.portfolio ?? false,
      portfolio_ordem: d.portfolio_ordem ?? 100,
      destaque: d.destaque ?? false,
      categoria: d.categoria || "Web",
      ano: d.ano ?? String(new Date().getFullYear()),
      capa: d.capa ?? "",
      imagens: d.imagens ?? [],
      criado_por: autor,
    })}
    returning *`;
  return p;
}

export async function atualizarProjeto(chave: string, entrada: Partial<EntradaProjeto>) {
  const atual = await acharProjeto(chave);
  if (!atual) throw new Error(`Projeto "${chave}" não encontrado.`);
  const d = esquemaProjeto.partial().parse(entrada);
  const campos: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) if (v !== undefined) campos[k] = v;
  if (campos.nome === "") delete campos.nome;
  if (Object.keys(campos).length === 0) return atual;
  const s = sql();
  if (campos.slug && campos.slug !== atual.slug) {
    const [existe] = await s`select 1 from projetos where slug = ${campos.slug as string}`;
    if (existe) throw new Error(`Já existe um projeto com o endereço "${campos.slug}".`);
  }
  if (campos.links) campos.links = s.json(campos.links as Link[]);
  const [p] = await s<Projeto[]>`update projetos set ${s(campos)} where id = ${atual.id} returning *`;
  return p;
}

export async function excluirProjeto(chave: string) {
  const atual = await acharProjeto(chave);
  if (!atual) throw new Error(`Projeto "${chave}" não encontrado.`);
  await sql()`delete from projetos where id = ${atual.id}`;
  return atual;
}

// ─── Tarefas ───────────────────────────────────────────────────────────────

export async function listarTarefas(
  filtro: { projeto?: string | null; situacao?: string; abertas?: boolean; atrasadas?: boolean; geral?: boolean; limite?: number } = {},
) {
  const s = sql();
  let projetoId: string | null = null;
  if (filtro.projeto) {
    const p = await acharProjeto(filtro.projeto);
    if (!p) throw new Error(`Projeto "${filtro.projeto}" não encontrado.`);
    projetoId = p.id;
  }
  return s<Tarefa[]>`
    select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
    where (${projetoId}::uuid is null or t.projeto_id = ${projetoId})
      and (${filtro.geral ?? false} = false or t.projeto_id is null)
      and (${filtro.situacao ?? null}::text is null or t.situacao = ${filtro.situacao ?? null})
      and (${filtro.abertas ?? false} = false or t.situacao in ('a_fazer','fazendo'))
      and (${filtro.atrasadas ?? false} = false or (t.situacao in ('a_fazer','fazendo') and t.prazo < ${hojeSql(s)}))
      and (p.id is null or p.situacao <> 'arquivado')
    order by case t.situacao when 'fazendo' then 0 when 'a_fazer' then 1 when 'feita' then 2 else 3 end,
      case t.prioridade when 'alta' then 0 when 'normal' then 1 else 2 end, t.prazo nulls last, coalesce(t.feita_em, t.criado_em) desc
    limit ${Math.min(Math.max(filtro.limite ?? 200, 1), 500)}`;
}

export async function acharTarefa(numeroOuId: string | number) {
  const s = sql();
  const k = String(numeroOuId).replace(/^#/, "").trim();
  const [t] = await s<Tarefa[]>`
    select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
    where (${/^\d+$/.test(k)} and t.numero = ${/^\d+$/.test(k) ? Number(k) : 0})
       or (${/^[0-9a-f-]{36}$/i.test(k)} and t.id::text = ${k})
    limit 1`;
  return t ?? null;
}

export async function criarTarefa(projeto: string | null | undefined, entrada: z.input<typeof esquemaTarefa>, autor: Autor) {
  const d = esquemaTarefa.parse(entrada);
  let projetoId: string | null = null;
  if (projeto) {
    const p = await acharProjeto(projeto);
    if (!p) throw new Error(`Projeto "${projeto}" não encontrado.`);
    projetoId = p.id;
  }
  const s = sql();
  const situacao = d.situacao ?? "a_fazer";
  const feita = situacao === "feita";
  const [t] = await s<{ id: string }[]>`
    insert into tarefas ${s({
      projeto_id: projetoId,
      titulo: d.titulo,
      detalhe: d.detalhe ?? "",
      situacao,
      prioridade: d.prioridade ?? "normal",
      prazo: d.prazo ?? null,
      criada_por: autor,
      feita_por: feita ? autor : null,
      feita_em: feita ? new Date() : null,
    })}
    returning id`;
  if (projetoId) await s`update projetos set atualizado_em = now() where id = ${projetoId}`;
  return (await acharTarefa(t.id))!;
}

export async function atualizarTarefa(
  chave: string | number,
  entrada: Partial<z.input<typeof esquemaTarefa>> & { projeto?: string | null },
  autor: Autor,
) {
  const atual = await acharTarefa(chave);
  if (!atual) throw new Error(`Tarefa ${chave} não encontrada.`);
  const { projeto, ...resto } = entrada;
  const d = esquemaTarefa.partial().parse(resto);
  const campos: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) if (v !== undefined) campos[k] = v;
  if (projeto !== undefined) {
    if (projeto === null || projeto === "") campos.projeto_id = null;
    else {
      const p = await acharProjeto(projeto);
      if (!p) throw new Error(`Projeto "${projeto}" não encontrado.`);
      campos.projeto_id = p.id;
    }
  }
  if (campos.situacao && campos.situacao !== atual.situacao) {
    if (campos.situacao === "feita") {
      campos.feita_por = autor;
      campos.feita_em = new Date();
    } else {
      campos.feita_por = null;
      campos.feita_em = null;
    }
  }
  if (Object.keys(campos).length === 0) return atual;
  const s = sql();
  await s`update tarefas set ${s(campos)} where id = ${atual.id}`;
  const projetoFinal = (campos.projeto_id as string | null | undefined) ?? atual.projeto_id;
  if (projetoFinal) await s`update projetos set atualizado_em = now() where id = ${projetoFinal}`;
  return (await acharTarefa(atual.id))!;
}

export async function excluirTarefa(chave: string | number) {
  const atual = await acharTarefa(chave);
  if (!atual) throw new Error(`Tarefa ${chave} não encontrada.`);
  await sql()`delete from tarefas where id = ${atual.id}`;
  return atual;
}

// ─── Ideias ────────────────────────────────────────────────────────────────

const colunasIdeia = (s: ReturnType<typeof sql>) => s`
  i.id, i.numero::int as numero, i.titulo, i.detalhe, i.situacao, i.projeto_id, p.nome as projeto_nome, p.slug as projeto_slug,
  i.criada_por, i.criado_em, i.atualizado_em`;

export async function listarIdeias(filtro: { situacao?: string } = {}) {
  const s = sql();
  return s<Ideia[]>`
    select ${colunasIdeia(s)} from ideias i left join projetos p on p.id = i.projeto_id
    where (${filtro.situacao ?? null}::text is null or i.situacao = ${filtro.situacao ?? null})
    order by case i.situacao when 'nova' then 0 when 'pensando' then 1 when 'virou_projeto' then 2 else 3 end, i.criado_em desc`;
}

export async function acharIdeia(chave: string | number) {
  const s = sql();
  const k = String(chave).replace(/^#/, "").trim();
  const [i] = await s<Ideia[]>`
    select ${colunasIdeia(s)} from ideias i left join projetos p on p.id = i.projeto_id
    where (${/^\d+$/.test(k)} and i.numero = ${/^\d+$/.test(k) ? Number(k) : 0})
       or (${/^[0-9a-f-]{36}$/i.test(k)} and i.id::text = ${k})
    limit 1`;
  return i ?? null;
}

export async function criarIdeia(entrada: z.input<typeof esquemaIdeia>, autor: Autor) {
  const d = esquemaIdeia.parse(entrada);
  const s = sql();
  const [i] = await s<{ id: string }[]>`
    insert into ideias ${s({ titulo: d.titulo, detalhe: d.detalhe ?? "", situacao: d.situacao ?? "nova", criada_por: autor })}
    returning id`;
  return (await acharIdeia(i.id))!;
}

export async function atualizarIdeia(chave: string | number, entrada: Partial<z.input<typeof esquemaIdeia>>) {
  const atual = await acharIdeia(chave);
  if (!atual) throw new Error(`Ideia ${chave} não encontrada.`);
  const d = esquemaIdeia.partial().parse(entrada);
  const campos: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) if (v !== undefined) campos[k] = v;
  if (Object.keys(campos).length === 0) return atual;
  const s = sql();
  await s`update ideias set ${s(campos)} where id = ${atual.id}`;
  return (await acharIdeia(atual.id))!;
}

/** Cria o projeto a partir da ideia e marca a ideia como "virou projeto". */
export async function ideiaParaProjeto(chave: string | number, autor: Autor) {
  const ideia = await acharIdeia(chave);
  if (!ideia) throw new Error(`Ideia ${chave} não encontrada.`);
  if (ideia.projeto_id) throw new Error(`Essa ideia já virou o projeto ${ideia.projeto_nome}.`);
  const projeto = await criarProjeto(
    { nome: ideia.titulo.slice(0, 80), descricao: ideia.detalhe, situacao: "ideia" },
    autor,
  );
  await sql()`update ideias set situacao = 'virou_projeto', projeto_id = ${projeto.id} where id = ${ideia.id}`;
  return projeto;
}

export async function excluirIdeia(chave: string | number) {
  const atual = await acharIdeia(chave);
  if (!atual) throw new Error(`Ideia ${chave} não encontrada.`);
  await sql()`delete from ideias where id = ${atual.id}`;
  return atual;
}

// ─── Vínculos com GitHub, Vercel, Netlify, Cloudflare, Supabase e Neon ────

export async function listarVinculos() {
  return sql()<(Vinculo & { projeto_nome: string; projeto_slug: string; projeto_logo: string })[]>`
    select v.id, v.projeto_id, v.provedor, v.recurso_id, v.nome, p.nome as projeto_nome, p.slug as projeto_slug, p.logo as projeto_logo
    from vinculos v join projetos p on p.id = v.projeto_id`;
}

export async function vincular(projeto: string, provedor: Provedor, recursoId: string, nome: string) {
  const p = await acharProjeto(projeto);
  if (!p) throw new Error(`Projeto "${projeto}" não encontrado.`);
  if (!PROVEDORES.includes(provedor)) throw new Error("Serviço desconhecido.");
  const id = recursoId.trim().slice(0, 200);
  if (!id) throw new Error("Falta o recurso.");
  const s = sql();
  await s`
    insert into vinculos (projeto_id, provedor, recurso_id, nome)
    values (${p.id}, ${provedor}, ${id}, ${nome.trim().slice(0, 200)})
    on conflict (provedor, recurso_id) do update set projeto_id = excluded.projeto_id, nome = excluded.nome`;
  await s`update projetos set atualizado_em = now() where id = ${p.id}`;
  return p;
}

export async function desvincular(provedor: Provedor, recursoId: string) {
  await sql()`delete from vinculos where provedor = ${provedor} and recurso_id = ${recursoId}`;
}

// ─── Visão geral e semana ──────────────────────────────────────────────────

export async function numerosGerais() {
  const s = sql();
  // Import tardio: vps.ts usa dinheiro.ts, que usa este arquivo.
  const { alertasVps, ultimaLeitura } = await import("./vps");
  const [[n], leitura] = await Promise.all([s<
    {
      em_andamento: number;
      no_ar: number;
      pausados: number;
      abertas: number;
      atrasadas: number;
      feitas_semana: number;
      ideias_novas: number;
      a_receber_atrasados: number;
      vps_alertas: number;
    }[]
  >`
    select
      (select count(*)::int from projetos where situacao = 'em_andamento') as em_andamento,
      (select count(*)::int from projetos where situacao in ('no_ar','entregue')) as no_ar,
      (select count(*)::int from projetos where situacao = 'pausado') as pausados,
      (select count(*)::int from tarefas t left join projetos p on p.id = t.projeto_id where t.situacao in ('a_fazer','fazendo') and (p.id is null or p.situacao <> 'arquivado')) as abertas,
      (select count(*)::int from tarefas t left join projetos p on p.id = t.projeto_id where t.situacao in ('a_fazer','fazendo') and t.prazo < ${hojeSql(s)} and (p.id is null or p.situacao <> 'arquivado')) as atrasadas,
      (select count(*)::int from tarefas where situacao = 'feita' and feita_em >= date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') as feitas_semana,
      (select count(*)::int from ideias where situacao in ('nova','pensando')) as ideias_novas,
      (select count(*)::int from recebimentos r where r.pago_em is null
        and r.valor_centavos > (select coalesce(sum(x.valor_centavos), 0) from recebimento_partes x where x.recebimento_id = r.id and x.pago_em is not null)
        and (r.vencimento < ${hojeSql(s)} or exists (select 1 from recebimento_partes x
          where x.recebimento_id = r.id and x.pago_em is null and x.vencimento < ${hojeSql(s)}))) as a_receber_atrasados,
      (select count(*)::int from avisos where visto_em is null)
        + (select count(*)::int from vps where vence_em <= ${hojeSql(s)} + 7) as vps_alertas`,
    ultimaLeitura(),
  ]);
  return { ...n, vps_alertas: n.vps_alertas + alertasVps(leitura).length };
}

/** Segunda-feira (AAAA-MM-DD) da semana de uma data, no fuso de Florianópolis. */
export async function segundaDe(data?: string | null) {
  const s = sql();
  const [r] = await s<{ semana: string }[]>`
    select to_char(date_trunc('week', coalesce(${data ?? null}::date, ${hojeSql(s)}))::date, 'YYYY-MM-DD') as semana`;
  return r.semana;
}

/** O que aconteceu numa semana: base do resumo semanal. */
export async function dadosDaSemana(data?: string | null) {
  const semana = await segundaDe(data);
  const s = sql();
  const inicio = s`(${semana}::date)::timestamp at time zone 'America/Sao_Paulo'`;
  const fim = s`(${semana}::date + 7)::timestamp at time zone 'America/Sao_Paulo'`;
  const [feitas, criadas, atrasadas, projetosMexidos, ideias] = await Promise.all([
    s<Tarefa[]>`select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
      where t.situacao = 'feita' and t.feita_em >= ${inicio} and t.feita_em < ${fim} order by t.feita_em`,
    s<Tarefa[]>`select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
      where t.criado_em >= ${inicio} and t.criado_em < ${fim} order by t.criado_em`,
    s<Tarefa[]>`select ${colunasTarefa(s)} from tarefas t left join projetos p on p.id = t.projeto_id
      where t.situacao in ('a_fazer','fazendo') and t.prazo < least(${semana}::date + 7, ${hojeSql(s)}) order by t.prazo`,
    s<Pick<Projeto, "slug" | "nome" | "situacao" | "progresso" | "proximo_passo">[]>`
      select slug, nome, situacao, progresso, proximo_passo from projetos
      where (atualizado_em >= ${inicio} and atualizado_em < ${fim}) or (criado_em >= ${inicio} and criado_em < ${fim})
      order by nome`,
    s<Ideia[]>`select ${colunasIdeia(s)} from ideias i left join projetos p on p.id = i.projeto_id
      where i.criado_em >= ${inicio} and i.criado_em < ${fim} order by i.criado_em`,
  ]);
  return { semana, feitas, criadas, atrasadas, projetosMexidos, ideias };
}

export async function listarResumos(limite = 12) {
  return sql()<Resumo[]>`
    select id, to_char(semana, 'YYYY-MM-DD') as semana, texto, criado_por, criado_em, atualizado_em
    from resumos order by semana desc limit ${Math.min(Math.max(limite, 1), 52)}`;
}

export async function salvarResumo(texto: string, semanaData: string | null | undefined, autor: Autor) {
  const t = z.string().trim().min(1).max(12000).parse(texto);
  const semana = await segundaDe(semanaData);
  const s = sql();
  await s`
    insert into resumos (semana, texto, criado_por) values (${semana}, ${t}, ${autor})
    on conflict (semana) do update set texto = excluded.texto, criado_por = excluded.criado_por`;
  return semana;
}

// ─── Portfólio público ─────────────────────────────────────────────────────

export async function projetosDoPortfolio() {
  return sql()<Projeto[]>`select * from projetos where portfolio order by portfolio_ordem, nome`;
}

// ─── Busca rápida (Ctrl + K) ───────────────────────────────────────────────

export type ItemBusca = {
  tipo: "projeto" | "tarefa" | "ideia";
  titulo: string;
  /** Texto menor embaixo do título (situação, projeto). */
  sub: string;
  href: string;
  /** Slug do projeto, para mostrar o logo dele. */
  projeto: string | null;
  /** Número da tarefa ou da ideia. */
  numero: number | null;
  /** Aberta (tarefa a fazer, ideia nova): aparece antes das fechadas. */
  aberta: boolean;
};

/** Tudo que a busca procura, já pronto para mostrar. Só títulos e situação. */
export async function indiceBusca(): Promise<ItemBusca[]> {
  const s = sql();
  const [projetos, tarefas, ideias] = await Promise.all([
    s<{ slug: string; nome: string; situacao: Projeto["situacao"]; tipo: Projeto["tipo"]; cliente: string }[]>`
      select slug, nome, situacao, tipo, cliente from projetos
      order by situacao = 'arquivado', atualizado_em desc`,
    s<{ numero: number; titulo: string; situacao: Tarefa["situacao"]; slug: string | null; nome: string | null }[]>`
      select t.numero::int as numero, t.titulo, t.situacao, p.slug, p.nome
      from tarefas t left join projetos p on p.id = t.projeto_id
      where t.situacao <> 'cancelada' and (p.id is null or p.situacao <> 'arquivado')
      order by t.situacao in ('feita'), coalesce(t.feita_em, t.criado_em) desc
      limit 800`,
    s<{ numero: number; titulo: string; situacao: Ideia["situacao"]; slug: string | null }[]>`
      select i.numero::int as numero, i.titulo, i.situacao, p.slug
      from ideias i left join projetos p on p.id = i.projeto_id
      where i.situacao <> 'descartada'
      order by i.criado_em desc
      limit 300`,
  ]);
  return [
    ...projetos.map((p) => ({
      tipo: "projeto" as const,
      titulo: p.nome,
      sub: [rotulos.situacao[p.situacao], p.cliente || rotulos.tipo[p.tipo]].join(" · "),
      href: `/painel/projetos/${p.slug}`,
      projeto: p.slug,
      numero: null,
      aberta: p.situacao !== "arquivado",
    })),
    ...tarefas.map((t) => ({
      tipo: "tarefa" as const,
      titulo: t.titulo,
      sub: [rotulos.tarefa[t.situacao], t.nome ?? "Geral"].join(" · "),
      href: t.slug
        ? `/painel/projetos/${t.slug}#tarefa-${t.numero}`
        : `/painel/pendencias${t.situacao === "feita" ? "?ver=concluidas" : ""}#tarefa-${t.numero}`,
      projeto: t.slug,
      numero: t.numero,
      aberta: t.situacao === "a_fazer" || t.situacao === "fazendo",
    })),
    ...ideias.map((i) => ({
      tipo: "ideia" as const,
      titulo: i.titulo,
      sub: rotulos.ideia[i.situacao],
      href: `/painel/ideias#ideia-${i.numero}`,
      projeto: i.slug,
      numero: i.numero,
      aberta: i.situacao === "nova" || i.situacao === "pensando",
    })),
  ];
}

/** Só o necessário para desenhar o logo de cada projeto. */
export async function logosProjetos() {
  return sql()<{ slug: string; nome: string; logo: string }[]>`select slug, nome, logo from projetos`;
}
