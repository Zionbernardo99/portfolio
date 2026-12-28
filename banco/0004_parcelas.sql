-- Pagamento em partes: cada parte que o cliente já pagou de um recebimento.
-- O recebimento fica quitado quando a soma das partes chega no valor total.

create table recebimento_partes (
  id uuid primary key default gen_random_uuid(),
  recebimento_id uuid not null references recebimentos (id) on delete cascade,
  valor_centavos bigint not null check (valor_centavos between 1 and 1000000000),
  pago_em date not null,
  criado_por text not null check (criado_por in ('zion', 'claude')),
  criado_em timestamptz not null default now()
);
create index recebimento_partes_recebimento on recebimento_partes (recebimento_id);

alter table recebimento_partes enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on recebimento_partes from anon, authenticated;
  end if;
end $$;

-- Taxa que a plataforma come do pagamento (ex.: Mercado Pago). Fixa em
-- centavos ou em porcentagem do valor; com porcentagem, ela vale.
alter table recebimentos
  add column taxa_centavos bigint not null default 0 check (taxa_centavos between 0 and 1000000000),
  add column taxa_pct numeric(5, 2) check (taxa_pct > 0 and taxa_pct < 100);
