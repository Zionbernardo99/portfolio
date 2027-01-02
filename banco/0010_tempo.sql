-- Tempo por projeto: as horas do Zion (cronômetro ou anotadas à mão) e as
-- conversas com o Claude (quantas mensagens e quanto tempo o Claude trabalhou).
-- Das conversas vem só a contagem: o texto das mensagens nunca chega aqui.

create table horas (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  projeto_id uuid not null references projetos (id) on delete cascade,
  inicio timestamptz not null,
  -- Sem fim = cronômetro rodando. Só pode ter um rodando.
  fim timestamptz,
  nota text not null default '' check (length(nota) <= 200),
  criado_por text not null default 'zion' check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  check (fim is null or fim > inicio),
  check (fim is null or fim - inicio <= interval '24 hours')
);
create index horas_projeto on horas (projeto_id, inicio desc);
create unique index horas_um_rodando on horas ((true)) where fim is null;

-- Cada conversa com o Claude. O projeto vem do repositório aberto nela ou
-- é escolhido no painel (escolhido = true, aí o repositório não muda mais).
create table claude_sessoes (
  sessao text primary key check (length(sessao) between 1 and 120),
  projeto_id uuid references projetos (id) on delete set null,
  escolhido boolean not null default false,
  repos text[] not null default '{}' check (cardinality(repos) <= 20),
  primeira timestamptz not null default now(),
  ultima timestamptz not null default now(),
  mensagens int not null default 0 check (mensagens >= 0),
  -- Tempo que o Claude passou trabalhando (do pedido até terminar a resposta).
  segundos int not null default 0 check (segundos >= 0),
  -- Começo da resposta que ainda está em andamento.
  turno_inicio timestamptz
);
create index claude_sessoes_projeto on claude_sessoes (projeto_id);

create table claude_mensagens (
  id bigint generated always as identity primary key,
  sessao text not null references claude_sessoes (sessao) on delete cascade,
  quando timestamptz not null default now(),
  segundos int not null default 0 check (segundos >= 0)
);
create index claude_mensagens_quando on claude_mensagens (quando);
create index claude_mensagens_sessao on claude_mensagens (sessao, quando desc);

alter table horas enable row level security;
alter table claude_sessoes enable row level security;
alter table claude_mensagens enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on horas, claude_sessoes, claude_mensagens from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
  end if;
end $$;
