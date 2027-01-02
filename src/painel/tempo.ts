import "server-only";
import { z } from "zod";
import { chaveDerivada } from "./cripto";
import { acharProjeto } from "./dados";
import { sql } from "./db";

/**
 * Tempo por projeto: as horas do Zion (cronômetro ou anotadas) e as conversas
 * com o Claude. Das conversas chega só a contagem, nunca o texto.
 */

/** Chave que o contador das conversas manda (guardada pelo próprio Claude, fora do código). */
export const chaveContador = () => chaveDerivada("claude-contador-v1");

/** Uma resposta do Claude que passa disso é conversa esquecida aberta: conta só até aqui. */
const TURNO_MAXIMO = 3 * 3600;

// ─── O que chega do contador ───────────────────────────────────────────────

const repo = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.-]{1,100}\/[a-z0-9_.-]{1,100}$/);

export const esquemaEvento = z.object({
  evento: z.enum(["mensagem", "fim"]),
  sessao: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,120}$/),
  /** Repositórios abertos na conversa; o primeiro é a pasta onde ela está. */
  repos: z.array(repo).max(20).optional().default([]),
});

/** Acha o projeto pelos repositórios: o da pasta atual primeiro, senão o único que tiver projeto. */
async function projetoDosRepos(repos: string[]) {
  if (!repos.length) return null;
  const linhas = await sql()<{ recurso: string; projeto_id: string }[]>`
    select lower(recurso_id) as recurso, projeto_id from vinculos
    where provedor = 'github' and lower(recurso_id) = any(${repos})`;
  const doPrimeiro = linhas.find((l) => l.recurso === repos[0]);
  if (doPrimeiro) return doPrimeiro.projeto_id;
  const projetos = [...new Set(linhas.map((l) => l.projeto_id))];
  return projetos.length === 1 ? projetos[0] : null;
}

/** "mensagem": o Zion mandou uma mensagem. "fim": o Claude terminou de responder. */
export async function registrarEvento(corpo: unknown) {
  const e = esquemaEvento.parse(corpo);
  const s = sql();
  if (e.evento === "mensagem") {
    const projeto = await projetoDosRepos(e.repos);
    await s`
      insert into claude_sessoes (sessao, projeto_id, repos, mensagens, turno_inicio)
      values (${e.sessao}, ${projeto}, ${e.repos}, 1, now())
      on conflict (sessao) do update set
        mensagens = claude_sessoes.mensagens + 1,
        ultima = now(),
        -- Mensagem no meio de uma resposta não reinicia a conta.
        turno_inicio = coalesce(claude_sessoes.turno_inicio, now()),
        repos = case when cardinality(excluded.repos) > 0 then excluded.repos else claude_sessoes.repos end,
        projeto_id = case when claude_sessoes.escolhido then claude_sessoes.projeto_id
          else coalesce(excluded.projeto_id, claude_sessoes.projeto_id) end`;
    await s`insert into claude_mensagens (sessao) values (${e.sessao})`;
    return;
  }
  // Fim da resposta: soma o tempo desde o pedido na conversa e na última mensagem.
  const [x] = await s<{ segundos: number }[]>`
    with antes as (
      select sessao, greatest(least(extract(epoch from now() - turno_inicio)::int, ${TURNO_MAXIMO}), 0) as seg
      from claude_sessoes where sessao = ${e.sessao} and turno_inicio is not null for update
    )
    update claude_sessoes cs set segundos = cs.segundos + a.seg, ultima = now(), turno_inicio = null
    from antes a where cs.sessao = a.sessao
    returning a.seg as segundos`;
  if (x?.segundos) {
    await s`
      update claude_mensagens set segundos = segundos + ${x.segundos}
      where id = (select id from claude_mensagens where sessao = ${e.sessao} order by quando desc limit 1)`;
  }
}

// ─── Cronômetro e horas anotadas ───────────────────────────────────────────

export type Hora = {
  id: string;
  numero: number;
  projeto_slug: string;
  projeto_nome: string;
  projeto_logo: string;
  inicio: string;
  fim: string | null;
  segundos: number;
  nota: string;
};

const colunasHora = (s: ReturnType<typeof sql>) => s`
  h.id, h.numero::int as numero, p.slug as projeto_slug, p.nome as projeto_nome, p.logo as projeto_logo,
  h.inicio, h.fim, extract(epoch from coalesce(h.fim, now()) - h.inicio)::int as segundos, h.nota`;

async function idDoProjeto(projeto: string) {
  const p = await acharProjeto(projeto);
  if (!p) throw new Error(`Projeto "${projeto}" não encontrado.`);
  return p.id;
}

export async function cronometroRodando() {
  const s = sql();
  const [h] = await s<Hora[]>`select ${colunasHora(s)} from horas h join projetos p on p.id = h.projeto_id where h.fim is null limit 1`;
  return h ?? null;
}

/** Começa a contar. Se já tinha um rodando (de outro projeto), ele para agora. */
export async function iniciarCronometro(projeto: string) {
  const pid = await idDoProjeto(projeto);
  const s = sql();
  await s.begin(async (t) => {
    await t`update horas set fim = greatest(now(), inicio + interval '1 second') where fim is null`;
    await t`insert into horas (projeto_id, inicio) values (${pid}, now())`;
  });
  return cronometroRodando();
}

/** Para o cronômetro. Mais de 24 horas rodando vira 24 horas (esqueceu ligado). */
export async function pararCronometro(nota?: string) {
  const s = sql();
  const [h] = await s<{ id: string }[]>`
    update horas set
      fim = least(greatest(now(), inicio + interval '1 second'), inicio + interval '24 hours'),
      nota = coalesce(${nota?.trim().slice(0, 200) || null}, nota)
    where fim is null returning id`;
  return h ?? null;
}

export const esquemaHoras = z.object({
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dia no formato AAAA-MM-DD"),
  /** "1:30", "1h30", "90 min", "1,5" (horas). */
  duracao: z.string().trim().min(1, "Diga quanto tempo"),
  nota: z.string().trim().max(200).optional(),
});

/** "1:30", "1h30", "1h", "45min", "1,5" viram minutos. */
export function lerDuracao(t: string) {
  const x = t.toLowerCase().replace(/\s/g, "");
  let m: RegExpMatchArray | null;
  if ((m = x.match(/^(\d{1,2}):(\d{2})$/))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = x.match(/^(\d{1,2})h(\d{1,2})?(min|m)?$/))) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  if ((m = x.match(/^(\d{1,4})(min|m)$/))) return Number(m[1]);
  if ((m = x.match(/^(\d{1,2})([.,]\d{1,2})?$/))) return Math.round(Number(`${m[1]}${(m[2] ?? "").replace(",", ".")}`) * 60);
  return NaN;
}

/** Anota horas feitas sem o cronômetro (começando ao meio-dia do dia dado). */
export async function anotarHoras(projeto: string, entrada: z.input<typeof esquemaHoras>) {
  const d = esquemaHoras.parse(entrada);
  const minutos = lerDuracao(d.duracao);
  if (!Number.isFinite(minutos) || minutos < 1) throw new Error("Tempo: escreva assim 1:30, 1h30, 45min ou 1,5");
  if (minutos > 24 * 60) throw new Error("No máximo 24 horas por vez.");
  const pid = await idDoProjeto(projeto);
  await sql()`
    insert into horas (projeto_id, inicio, fim, nota)
    values (${pid}, (${d.dia}::date + time '12:00') at time zone 'America/Sao_Paulo',
      (${d.dia}::date + time '12:00') at time zone 'America/Sao_Paulo' + make_interval(mins => ${minutos}), ${d.nota ?? ""})`;
}

export async function excluirHora(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Horário não encontrado.");
  await sql()`delete from horas where id = ${id}`;
}

// ─── Leitura ───────────────────────────────────────────────────────────────

export type TempoProjeto = {
  slug: string;
  nome: string;
  logo: string;
  cores: string[];
  situacao: string;
  /** Horas do Zion (cronômetro e anotadas), em segundos. */
  meu: number;
  meu_mes: number;
  /** Tempo do Claude trabalhando, em segundos. */
  claude: number;
  claude_mes: number;
  mensagens: number;
  mensagens_mes: number;
  conversas: number;
};

/** Tudo por projeto: total e o mês atual (no fuso de Florianópolis). */
export async function tempoPorProjeto(): Promise<TempoProjeto[]> {
  const s = sql();
  const mes = s`date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'`;
  return s<TempoProjeto[]>`
    with h as (
      select projeto_id,
        sum(extract(epoch from coalesce(fim, now()) - inicio))::int as meu,
        coalesce(sum(extract(epoch from coalesce(fim, now()) - greatest(inicio, ${mes}))) filter (where coalesce(fim, now()) > ${mes}), 0)::int as meu_mes
      from horas group by 1
    ),
    c as (
      select cs.projeto_id, count(distinct cs.sessao)::int as conversas,
        count(m.id)::int as mensagens, coalesce(sum(m.segundos), 0)::int as claude,
        count(m.id) filter (where m.quando >= ${mes})::int as mensagens_mes,
        coalesce(sum(m.segundos) filter (where m.quando >= ${mes}), 0)::int as claude_mes
      from claude_sessoes cs left join claude_mensagens m on m.sessao = cs.sessao
      where cs.projeto_id is not null group by 1
    )
    select p.slug, p.nome, p.logo, p.cores, p.situacao,
      coalesce(h.meu, 0) as meu, coalesce(h.meu_mes, 0) as meu_mes,
      coalesce(c.claude, 0) as claude, coalesce(c.claude_mes, 0) as claude_mes,
      coalesce(c.mensagens, 0) as mensagens, coalesce(c.mensagens_mes, 0) as mensagens_mes,
      coalesce(c.conversas, 0) as conversas
    from projetos p left join h on h.projeto_id = p.id left join c on c.projeto_id = p.id
    where h.projeto_id is not null or c.projeto_id is not null
    order by coalesce(h.meu, 0) + coalesce(c.claude, 0) desc, coalesce(c.mensagens, 0) desc`;
}

export type Conversa = {
  sessao: string;
  projeto_slug: string | null;
  projeto_nome: string | null;
  projeto_logo: string | null;
  repos: string[];
  primeira: string;
  ultima: string;
  mensagens: number;
  segundos: number;
  escolhido: boolean;
};

/** Conversas mais recentes (de um projeto, ou todas). */
export async function listarConversas(filtro: { projeto?: string; semProjeto?: boolean; limite?: number } = {}) {
  const s = sql();
  const pid = filtro.projeto ? await idDoProjeto(filtro.projeto) : null;
  return s<Conversa[]>`
    select cs.sessao, p.slug as projeto_slug, p.nome as projeto_nome, p.logo as projeto_logo, cs.repos,
      cs.primeira, cs.ultima, cs.mensagens, cs.segundos, cs.escolhido
    from claude_sessoes cs left join projetos p on p.id = cs.projeto_id
    where (${pid}::uuid is null or cs.projeto_id = ${pid})
      and (${filtro.semProjeto ?? false} = false or cs.projeto_id is null)
    order by cs.ultima desc
    limit ${Math.min(filtro.limite ?? 30, 200)}`;
}

/** Diz de qual projeto é a conversa (ou tira o projeto, com null). */
export async function ligarConversa(sessao: string, projeto: string | null) {
  const pid = projeto ? await idDoProjeto(projeto) : null;
  const [x] = await sql()<{ sessao: string }[]>`
    update claude_sessoes set projeto_id = ${pid}, escolhido = ${pid !== null} where sessao = ${sessao} returning sessao`;
  if (!x) throw new Error("Conversa não encontrada.");
}

export async function horasDoProjeto(projeto: string, limite = 20) {
  const s = sql();
  const pid = await idDoProjeto(projeto);
  return s<Hora[]>`
    select ${colunasHora(s)} from horas h join projetos p on p.id = h.projeto_id
    where h.projeto_id = ${pid} order by h.inicio desc limit ${limite}`;
}

/** Os totais do mês, somando todos os projetos (e as conversas sem projeto). */
export async function totaisDoMes() {
  const s = sql();
  const mes = s`date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'`;
  const [t] = await s<{ meu: number; claude: number; mensagens: number; conversas: number }[]>`
    select
      (select coalesce(sum(extract(epoch from coalesce(fim, now()) - greatest(inicio, ${mes}))), 0)::int from horas where coalesce(fim, now()) > ${mes}) as meu,
      (select coalesce(sum(segundos), 0)::int from claude_mensagens where quando >= ${mes}) as claude,
      (select count(*)::int from claude_mensagens where quando >= ${mes}) as mensagens,
      (select count(distinct sessao)::int from claude_mensagens where quando >= ${mes}) as conversas`;
  return t;
}

/** Quando chegou a última batida do contador (null = nunca chegou). */
export async function ultimaBatida() {
  const [x] = await sql()<{ ultima: Date | null }[]>`select max(ultima) as ultima from claude_sessoes`;
  return x?.ultima ?? null;
}
