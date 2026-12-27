-- Cores da marca de cada projeto (efeito dos cartões no painel). Até 3, em #rrggbb.
alter table projetos add column if not exists cores text[] not null default '{}'
  check (cardinality(cores) <= 3);
