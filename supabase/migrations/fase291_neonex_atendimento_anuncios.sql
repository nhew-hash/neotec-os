-- Fase 291: NEONEX — IA que atende quem chega pelos anúncios de clique para
-- WhatsApp (restaurante, site, agendamento, tráfego pago, robô/CRM) no número
-- ligado à instância do Prostec, faz as perguntas e marca a call.
-- Só acrescenta: colunas novas com padrão e uma tabela de configuração.
-- Nada existente muda de comportamento: o atendimento nasce DESLIGADO
-- (ativo = false) e em modo teste (não envia nada de verdade). Idempotente.

-- 1) Conversas: separa prospecção da Iara (prostec) de atendimento de anúncio (neonex_anuncio).
alter table prostec_conversas add column if not exists canal text not null default 'prostec';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'prostec_conversas_canal_check') then
    alter table prostec_conversas add constraint prostec_conversas_canal_check check (canal in ('prostec', 'neonex_anuncio'));
  end if;
end $$;
alter table prostec_conversas add column if not exists neonex_anuncio text;
alter table prostec_conversas add column if not exists neonex_dados jsonb not null default '{}'::jsonb;
alter table prostec_conversas add column if not exists neonex_cliente_id uuid references neonex_clientes(id) on delete set null;
create index if not exists idx_prostec_conversas_canal on prostec_conversas(canal, ultima_mensagem_em desc);

-- 2) Quadro da Neonex: de qual anúncio veio e qual conversa.
alter table neonex_clientes add column if not exists anuncio text;
alter table neonex_clientes add column if not exists conversa_id uuid references prostec_conversas(id) on delete set null;
create index if not exists neonex_clientes_data_call_idx on neonex_clientes (data_call) where data_call is not null;

-- 3) Configuração (uma linha só).
create table if not exists neonex_atendimento (
  id uuid primary key default gen_random_uuid(),
  ativo boolean not null default false,
  modo text not null default 'teste' check (modo in ('teste', 'real')),
  nome_responsavel text not null default 'Nhew',
  -- Ex.: {"dias":[1,2,3,4,5],"janelas":[{"inicio":"09:00","fim":"11:30"},{"inicio":"14:00","fim":"17:00"}],"duracaoMin":30,"antecedenciaHoras":2}
  -- null = a IA pergunta o dia e o período que a pessoa prefere e o Nhew confirma.
  horarios_call jsonb,
  duracao_call_min integer not null default 30,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into neonex_atendimento (ativo) select false where not exists (select 1 from neonex_atendimento);

drop trigger if exists neonex_atendimento_updated_at on neonex_atendimento;
create trigger neonex_atendimento_updated_at before update on neonex_atendimento
  for each row execute function set_updated_at();

alter table neonex_atendimento enable row level security;
drop policy if exists neonex_atendimento_gestao on neonex_atendimento;
create policy neonex_atendimento_gestao on neonex_atendimento
  for all to authenticated
  using (current_user_cargo() in ('admin', 'gerente'))
  with check (current_user_cargo() in ('admin', 'gerente'));
revoke all on neonex_atendimento from anon, public;
grant select, update on neonex_atendimento to authenticated;
grant all on neonex_atendimento to service_role;
