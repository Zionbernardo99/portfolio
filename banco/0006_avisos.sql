-- Avisos que o Coolify (VPS) manda por webhook: deploy, app parado, disco,
-- backup. Fica só o que serve para mostrar no painel; o corpo original vai
-- em "dados" para consulta. Avisos com mais de 90 dias são apagados sozinhos.

create table avisos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  origem text not null default 'coolify' check (origem in ('coolify')),
  evento text not null check (length(evento) between 1 and 60),
  sucesso boolean,
  mensagem text not null default '' check (length(mensagem) <= 500),
  alvo text not null default '' check (length(alvo) <= 120),
  link text not null default '' check (length(link) <= 500),
  dados jsonb not null default '{}'::jsonb,
  recebido_em timestamptz not null default now(),
  visto_em timestamptz
);
create index avisos_recebido on avisos (recebido_em desc);

-- Ninguém de fora: RLS ligado e sem políticas (o painel usa a conexão direta).
alter table avisos enable row level security;
