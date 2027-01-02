-- Histórico dos sites: um resumo por site por dia (quantas vezes o medidor
-- conferiu, quantas o site estava no ar e o tempo de resposta). Guarda 90 dias.
-- As leituras completas continuam guardando só 8 dias.

create table site_dias (
  url text not null check (length(url) <= 500),
  dia date not null,
  checagens int not null default 0 check (checagens >= 0),
  no_ar int not null default 0 check (no_ar >= 0 and no_ar <= checagens),
  -- Soma e quantidade dos tempos de resposta de quando estava no ar.
  ms_soma bigint not null default 0 check (ms_soma >= 0),
  ms_n int not null default 0 check (ms_n >= 0),
  primary key (url, dia)
);
create index site_dias_dia on site_dias (dia);

alter table site_dias enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on site_dias from anon, authenticated;
  end if;
end $$;

-- Começa com o que já tem nas leituras guardadas (até 8 dias para trás).
insert into site_dias (url, dia, checagens, no_ar, ms_soma, ms_n)
select s->>'url',
  (l.recebido_em at time zone 'America/Sao_Paulo')::date,
  count(*),
  count(*) filter (where (s->>'status')::int < 400),
  coalesce(sum((s->>'ms')::bigint) filter (where (s->>'status')::int < 400 and s->>'ms' is not null), 0),
  count(*) filter (where (s->>'status')::int < 400 and s->>'ms' is not null)
from vps_leituras l
cross join lateral jsonb_array_elements(coalesce(l.dados->'sites', '[]'::jsonb)) s
where s->>'url' like 'https://%'
group by 1, 2
on conflict do nothing;
