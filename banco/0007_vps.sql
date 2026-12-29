-- Página da VPS: os dados de pagamento (preenchidos no painel) e as leituras
-- que o medidor da própria VPS manda a cada 5 minutos.

create table vps (
  id smallint primary key default 1 check (id = 1),
  nome text not null default 'VPS' check (length(nome) between 1 and 80),
  provedor text not null default '' check (length(provedor) <= 60),
  plano text not null default '' check (length(plano) <= 60),
  regiao text not null default '' check (length(regiao) <= 60),
  contratado_em date,
  vence_em date,
  valor_centavos integer check (valor_centavos is null or valor_centavos between 0 and 1000000000),
  renovacao_centavos integer check (renovacao_centavos is null or renovacao_centavos between 0 and 1000000000),
  frequencia text not null default 'mensal' check (frequencia in ('mensal', 'anual')),
  reembolso_ate date,
  notas text not null default '' check (length(notas) <= 4000),
  atualizado_em timestamptz not null default now()
);

create table vps_leituras (
  id bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  dados jsonb not null
);
create index vps_leituras_recebido on vps_leituras (recebido_em desc);

alter table vps enable row level security;
alter table vps_leituras enable row level security;

insert into vps (nome, provedor, plano, regiao, contratado_em, vence_em, valor_centavos, renovacao_centavos, frequencia, reembolso_ate, notas)
values (
  'VPS Hostinger KVM 2', 'Hostinger', 'KVM 2', 'São Paulo',
  '2026-12-28', '2027-01-28', 5999, 10899, 'mensal', '2027-01-27',
  '- Coolify em coolify.zionbernardo.tech, com verificação em duas etapas.
- Acesso só por chave SSH. Firewall da Hostinger libera só as portas 22, 80 e 443.
- Avisos do Coolify chegam por e-mail (só falhas) e aqui no painel (tudo).
- Backup do Coolify todo dia às 3h, com cópia no Backblaze B2 (bucket coolify-backup-zion). Guarda 7.
- A chave mestra do Coolify (APP_KEY) está guardada no PC. Sem ela o backup não abre.'
);
