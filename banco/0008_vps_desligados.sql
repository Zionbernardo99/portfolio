-- Apps que o Zion desligou de propósito pelo painel (código do app no Coolify).
-- Esses não viram aviso de "está parado".

alter table vps
  add column desligados text[] not null default '{}'
  check (cardinality(desligados) <= 50);
