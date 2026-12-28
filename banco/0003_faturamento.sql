-- Faturamento: o que cada projeto custa e o que já entrou de dinheiro.
-- Valores em centavos (inteiro) para a conta nunca arredondar errado.
-- Sem projeto = gasto ou recebimento geral (ex.: a VPS que serve todos).

create table gastos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  projeto_id uuid references projetos (id) on delete set null,
  descricao text not null check (length(descricao) between 1 and 200),
  valor_centavos bigint not null check (valor_centavos between 1 and 1000000000),
  -- unico: pago uma vez; mensal e anual: repetem a partir do início até o fim
  frequencia text not null default 'mensal' check (frequencia in ('unico', 'mensal', 'anual')),
  inicio date not null,
  fim date,
  criado_por text not null check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (fim is null or fim >= inicio)
);
create index gastos_projeto on gastos (projeto_id);
create trigger gastos_atualizado before update on gastos
  for each row execute function painel_tocar_atualizado();

create table recebimentos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  projeto_id uuid references projetos (id) on delete set null,
  descricao text not null check (length(descricao) between 1 and 200),
  pagador text not null default '' check (length(pagador) <= 80),
  valor_centavos bigint not null check (valor_centavos between 1 and 1000000000),
  vencimento date,
  pago_em date,
  criado_por text not null check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index recebimentos_projeto on recebimentos (projeto_id);
create trigger recebimentos_atualizado before update on recebimentos
  for each row execute function painel_tocar_atualizado();

alter table gastos enable row level security;
alter table recebimentos enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on gastos, recebimentos from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
  end if;
end $$;
