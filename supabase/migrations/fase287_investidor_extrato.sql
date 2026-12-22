-- ============================================================================
-- NEOTEC OS — MIGRAÇÃO FASE 287 (Supabase / PostgreSQL)
-- Extrato do investidor: entradas e saídas + vendas simuladas.
-- Idempotente (pode rodar de novo sem quebrar).
--
-- 1. Dois tipos novos de movimento:
--    - retorno        = lucro pago ao investidor (sai dinheiro, capital fica igual)
--    - reinvestimento = lucro que voltou pro capital (entra no capital sem Pix)
--    "aporte" continua sendo dinheiro que entrou e "saque" a devolução de capital.
-- 2. investidor_vendas: vendas feitas com o dinheiro do investidor. Quando
--    não se sabe qual aparelho foi, a venda é registrada como SIMULADA
--    (simulada = true) a partir do lucro que foi pago, e o painel mostra
--    isso como valor estimado.
-- 3. vw_investidor_resumo ganha colunas novas no fim (create or replace
--    só aceita coluna nova no fim). O filtro da Fase 285 continua: equipe
--    vê todos, investidor logado vê só o próprio.
-- ============================================================================

alter type tipo_movimento_investidor add value if not exists 'retorno';
alter type tipo_movimento_investidor add value if not exists 'reinvestimento';

-- ----------------------------------------------------------------------------
-- 2. VENDAS DO INVESTIDOR (reais ou simuladas)
-- ----------------------------------------------------------------------------
create table if not exists investidor_vendas (
  id uuid primary key default gen_random_uuid(),
  investidor_id uuid not null references investidores(id) on delete cascade,
  data timestamptz not null default now(),
  aparelho text not null,
  valor_compra numeric(12,2) check (valor_compra is null or valor_compra >= 0),
  valor_venda numeric(12,2) check (valor_venda is null or valor_venda >= 0),
  lucro_investidor numeric(12,2) not null check (lucro_investidor >= 0),
  simulada boolean not null default true,
  observacao text,
  usuario_id uuid references usuarios(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_investidor_vendas on investidor_vendas(investidor_id, data);

comment on table investidor_vendas is 'Vendas feitas com o capital do investidor. simulada = true quando o aparelho exato não é conhecido e a venda foi montada a partir do lucro pago.';

alter table investidor_vendas enable row level security;

drop policy if exists "investidor_vendas_admin_gerente_all" on investidor_vendas;
create policy "investidor_vendas_admin_gerente_all" on investidor_vendas for all
  using (
    exists (select 1 from investidores i where i.id = investidor_vendas.investidor_id and i.loja_id = current_user_loja_id())
    and current_user_cargo() in ('admin', 'gerente')
  )
  with check (
    exists (select 1 from investidores i where i.id = investidor_vendas.investidor_id and i.loja_id = current_user_loja_id())
    and current_user_cargo() in ('admin', 'gerente')
  );

drop policy if exists "investidor_vendas_self_select" on investidor_vendas;
create policy "investidor_vendas_self_select" on investidor_vendas for select
  using (investidor_id = current_user_investidor_id());

grant select, insert, update, delete on investidor_vendas to authenticated;
revoke all on investidor_vendas from anon;

-- ----------------------------------------------------------------------------
-- 3. RESUMO
-- Usa tipo::text pra não depender dos valores novos do enum nesta mesma
-- transação.
-- ----------------------------------------------------------------------------
create or replace view vw_investidor_resumo as
select
  i.id as investidor_id,
  i.nome,
  coalesce(mov.aportes, 0) as capital_investido,
  coalesce(mov.saques, 0) as total_sacado,
  coalesce(aplicado.total, 0) as capital_aplicado,
  coalesce(lucro.total, 0) + coalesce(vendas.lucro, 0) as lucro,
  coalesce(mov.aportes, 0) + coalesce(mov.reinvestido, 0) - coalesce(mov.saques, 0) - coalesce(aplicado.total, 0) as capital_livre,
  case
    when coalesce(mov.aportes, 0) + coalesce(mov.reinvestido, 0) = 0 then 0
    else round(((coalesce(mov.retornos, 0) + coalesce(mov.reinvestido, 0)) / (coalesce(mov.aportes, 0) + coalesce(mov.reinvestido, 0))) * 100, 2)
  end as rentabilidade_pct,
  coalesce(mov.retornos, 0) as total_retornos,
  coalesce(mov.reinvestido, 0) as total_reinvestido,
  coalesce(mov.aportes, 0) + coalesce(mov.reinvestido, 0) - coalesce(mov.saques, 0) as capital_atual,
  coalesce(vendas.qtd, 0) as qtd_vendas,
  coalesce(vendas.lucro, 0) as lucro_vendas
from investidores i
left join (
  select investidor_id,
    sum(valor) filter (where tipo::text = 'aporte') as aportes,
    sum(valor) filter (where tipo::text = 'saque') as saques,
    sum(valor) filter (where tipo::text = 'retorno') as retornos,
    sum(valor) filter (where tipo::text = 'reinvestimento') as reinvestido
  from investidor_movimentos
  group by investidor_id
) mov on mov.investidor_id = i.id
left join (
  select investidor_id, sum(custo) as total from aparelhos
  where investidor_id is not null and status <> 'vendido'
  group by investidor_id
) aplicado on aplicado.investidor_id = i.id
left join (
  select a.investidor_id, sum(vi.valor - vi.custo) as total
  from aparelhos a
  join venda_itens vi on vi.aparelho_id = a.id
  where a.investidor_id is not null
  group by a.investidor_id
) lucro on lucro.investidor_id = i.id
left join (
  select investidor_id, count(*) as qtd, sum(lucro_investidor) as lucro
  from investidor_vendas
  group by investidor_id
) vendas on vendas.investidor_id = i.id
where eh_equipe_ou_servidor() or i.id = current_user_investidor_id();

grant select on vw_investidor_resumo to authenticated;
revoke select on vw_investidor_resumo from anon;

notify pgrst, 'reload schema';

-- ============================================================================
-- FIM DA MIGRAÇÃO FASE 287
-- ============================================================================
