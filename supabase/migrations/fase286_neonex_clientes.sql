-- Fase 286: NEONEX — quadro manual de clientes, separado do CRM da loja.
-- Cadastro feito à mão pela equipe; a ficha do cliente é o roteiro da 1ª call
-- (ramo, tamanho, maior dor, como faz hoje, faixa de R$ 2 a 4 mil).
-- Só tabelas e políticas novas: nada existente é alterado. Idempotente.
-- Acesso: só equipe interna (admin, gerente, vendedor) da mesma loja.
-- Cliente do portal, investidor, indicador, técnico e caixa não veem nada.

create table if not exists neonex_clientes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default current_user_loja_id() references lojas(id) on delete cascade,
  nome text not null,
  empresa text,
  telefone text,
  email text,
  cidade text,
  origem text,
  ramo text,
  tamanho_empresa text,
  maior_dor text,
  como_faz_hoje text,
  solucao_desejada text,
  faixa_orcamento text,
  anotacoes text,
  etapa text not null default 'novo',
  data_call timestamptz,
  data_call_nhew timestamptz,
  data_visita timestamptz,
  data_entrega date,
  motivo_perda text,
  created_by uuid references usuarios(id) on delete set null,
  updated_by uuid references usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'neonex_clientes_etapa_check') then
    alter table neonex_clientes add constraint neonex_clientes_etapa_check
      check (etapa in ('novo', 'call_marcada', 'call_nhew', 'visita_integracao', 'entrega', 'perdido'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'neonex_clientes_faixa_check') then
    alter table neonex_clientes add constraint neonex_clientes_faixa_check
      check (faixa_orcamento is null or faixa_orcamento in ('fez_sentido', 'precisa_pensar', 'acima', 'nao_perguntado'));
  end if;
end $$;

create index if not exists neonex_clientes_loja_etapa_idx on neonex_clientes (loja_id, etapa, updated_at desc);

drop trigger if exists neonex_clientes_updated_at on neonex_clientes;
create trigger neonex_clientes_updated_at before update on neonex_clientes
  for each row execute function set_updated_at();

create table if not exists neonex_historico (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default current_user_loja_id() references lojas(id) on delete cascade,
  cliente_id uuid not null references neonex_clientes(id) on delete cascade,
  tipo text not null,
  descricao text,
  usuario_id uuid references usuarios(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists neonex_historico_cliente_idx on neonex_historico (cliente_id, created_at desc);

-- RLS: só equipe interna da mesma loja.
alter table neonex_clientes enable row level security;
alter table neonex_historico enable row level security;

drop policy if exists neonex_clientes_equipe on neonex_clientes;
create policy neonex_clientes_equipe on neonex_clientes
  for select to authenticated
  using (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

drop policy if exists neonex_clientes_equipe_insert on neonex_clientes;
create policy neonex_clientes_equipe_insert on neonex_clientes
  for insert to authenticated
  with check (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

drop policy if exists neonex_clientes_equipe_update on neonex_clientes;
create policy neonex_clientes_equipe_update on neonex_clientes
  for update to authenticated
  using (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id())
  with check (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

drop policy if exists neonex_clientes_gestao_delete on neonex_clientes;
create policy neonex_clientes_gestao_delete on neonex_clientes
  for delete to authenticated
  using (current_user_cargo() in ('admin', 'gerente') and loja_id = current_user_loja_id());

drop policy if exists neonex_historico_equipe on neonex_historico;
create policy neonex_historico_equipe on neonex_historico
  for select to authenticated
  using (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

drop policy if exists neonex_historico_equipe_insert on neonex_historico;
create policy neonex_historico_equipe_insert on neonex_historico
  for insert to authenticated
  with check (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

revoke all on neonex_clientes, neonex_historico from anon, public;
grant select, insert, update, delete on neonex_clientes to authenticated;
grant select, insert on neonex_historico to authenticated;
grant all on neonex_clientes, neonex_historico to service_role;
