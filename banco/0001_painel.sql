-- Painel do Zion: projetos, tarefas, ideias, ligações com GitHub e hospedagens,
-- resumos semanais e o login do conector do Claude (OAuth).
--
-- O site fala com o banco só pelo servidor, com a URL de conexão do Postgres.
-- Ninguém acessa pela API pública do Supabase: RLS ligado em tudo e sem
-- nenhuma política, ou seja, o papel "anon" e o "authenticated" não leem nada.

create extension if not exists pgcrypto;

create or replace function painel_tocar_atualizado() returns trigger
language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- ─── Projetos ──────────────────────────────────────────────────────────────

create table projetos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  nome text not null check (length(nome) between 1 and 80),
  resumo text not null default '' check (length(resumo) <= 300),
  descricao text not null default '' check (length(descricao) <= 6000),
  funcionalidades text[] not null default '{}' check (cardinality(funcionalidades) <= 40),
  situacao text not null default 'em_andamento'
    check (situacao in ('ideia', 'em_andamento', 'pausado', 'no_ar', 'entregue', 'arquivado')),
  progresso int not null default 0 check (progresso between 0 and 100),
  proximo_passo text not null default '' check (length(proximo_passo) <= 400),
  tipo text not null default 'pessoal' check (tipo in ('pessoal', 'cliente', 'trabalho', 'estudo')),
  cliente text not null default '' check (length(cliente) <= 80),
  logo text not null default '' check (length(logo) <= 500),
  site_url text not null default '' check (length(site_url) <= 500),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array'),
  tecnologias text[] not null default '{}' check (cardinality(tecnologias) <= 40),
  -- Portfólio público (zionbernardo.vercel.app)
  portfolio boolean not null default false,
  portfolio_ordem int not null default 100,
  destaque boolean not null default false,
  categoria text not null default 'Web' check (length(categoria) <= 40),
  ano text not null default '' check (length(ano) <= 20),
  capa text not null default '' check (length(capa) <= 500),
  imagens text[] not null default '{}' check (cardinality(imagens) <= 30),
  criado_por text not null default 'zion' check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger projetos_atualizado before update on projetos
  for each row execute function painel_tocar_atualizado();

-- ─── Tarefas (sem projeto = pendência geral) ───────────────────────────────

create table tarefas (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  projeto_id uuid references projetos (id) on delete cascade,
  titulo text not null check (length(titulo) between 1 and 200),
  detalhe text not null default '' check (length(detalhe) <= 4000),
  situacao text not null default 'a_fazer' check (situacao in ('a_fazer', 'fazendo', 'feita', 'cancelada')),
  prioridade text not null default 'normal' check (prioridade in ('baixa', 'normal', 'alta')),
  prazo date,
  criada_por text not null check (criada_por in ('zion', 'claude')),
  feita_por text check (feita_por in ('zion', 'claude')),
  feita_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check ((situacao = 'feita') = (feita_em is not null and feita_por is not null))
);
create index tarefas_projeto on tarefas (projeto_id);
create index tarefas_abertas on tarefas (situacao) where situacao in ('a_fazer', 'fazendo');
create index tarefas_feitas on tarefas (feita_em) where feita_em is not null;
create trigger tarefas_atualizado before update on tarefas
  for each row execute function painel_tocar_atualizado();

-- ─── Ideias ────────────────────────────────────────────────────────────────

create table ideias (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  titulo text not null check (length(titulo) between 1 and 200),
  detalhe text not null default '' check (length(detalhe) <= 4000),
  situacao text not null default 'nova' check (situacao in ('nova', 'pensando', 'virou_projeto', 'descartada')),
  projeto_id uuid references projetos (id) on delete set null,
  criada_por text not null check (criada_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger ideias_atualizado before update on ideias
  for each row execute function painel_tocar_atualizado();

-- ─── O que cada projeto tem em cada serviço ────────────────────────────────

create table vinculos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references projetos (id) on delete cascade,
  provedor text not null check (provedor in ('github', 'vercel', 'netlify', 'cloudflare', 'supabase', 'neon')),
  -- github: "dono/repo"; nos outros, o id do recurso no serviço
  recurso_id text not null check (length(recurso_id) between 1 and 200),
  nome text not null default '' check (length(nome) <= 200),
  criado_em timestamptz not null default now(),
  unique (provedor, recurso_id)
);
create index vinculos_projeto on vinculos (projeto_id);

-- ─── Resumos semanais ──────────────────────────────────────────────────────

create table resumos (
  id uuid primary key default gen_random_uuid(),
  semana date not null unique, -- segunda-feira da semana
  texto text not null check (length(texto) between 1 and 12000),
  criado_por text not null check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger resumos_atualizado before update on resumos
  for each row execute function painel_tocar_atualizado();

-- ─── Conector do Claude (OAuth 2.1) ────────────────────────────────────────

create table oauth_clientes (
  client_id text primary key,
  nome text not null default '' check (length(nome) <= 200),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 10),
  criado_em timestamptz not null default now()
);

-- Só o hash (SHA-256) dos códigos e tokens fica guardado.
create table oauth_codigos (
  codigo_hash text primary key,
  client_id text not null references oauth_clientes (client_id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  expira_em timestamptz not null,
  usado_em timestamptz
);

create table oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references oauth_clientes (client_id) on delete cascade,
  access_hash text not null unique,
  refresh_hash text not null unique,
  expira_em timestamptz not null,
  refresh_expira_em timestamptz not null,
  criado_em timestamptz not null default now(),
  ultimo_uso timestamptz,
  revogado_em timestamptz
);
create index oauth_tokens_cliente on oauth_tokens (client_id);

-- ─── Ninguém de fora: RLS ligado e sem políticas ───────────────────────────

alter table projetos enable row level security;
alter table tarefas enable row level security;
alter table ideias enable row level security;
alter table vinculos enable row level security;
alter table resumos enable row level security;
alter table oauth_clientes enable row level security;
alter table oauth_codigos enable row level security;
alter table oauth_tokens enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
    revoke execute on all functions in schema public from anon, authenticated;
  end if;
end $$;
