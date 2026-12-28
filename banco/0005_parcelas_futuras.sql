-- Parcela que ainda vai entrar: tem vencimento e fica sem pago_em até o
-- cliente pagar. Parcela que já entrou tem pago_em.
alter table recebimento_partes alter column pago_em drop not null;
alter table recebimento_partes add column vencimento date;
alter table recebimento_partes add constraint recebimento_partes_com_data
  check (pago_em is not null or vencimento is not null);
