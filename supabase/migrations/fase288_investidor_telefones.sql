-- ============================================================================
-- NEOTEC OS — MIGRAÇÃO FASE 288 (Supabase / PostgreSQL)
-- Telefones do investidor que ainda estão na loja. Reaproveita
-- investidor_vendas com um status: 'vendido' (venda feita, com lucro) ou
-- 'em_estoque' (aparelho comprado com o dinheiro dele, esperando venda).
-- Não usa a tabela aparelhos pra não misturar com o estoque real da loja.
-- Idempotente.
-- ============================================================================

alter table investidor_vendas add column if not exists status text not null default 'vendido';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'investidor_vendas_status_check') then
    alter table investidor_vendas add constraint investidor_vendas_status_check check (status in ('vendido', 'em_estoque'));
  end if;
end $$;

comment on column investidor_vendas.status is 'vendido = venda feita (lucro_investidor é o que ele ganhou); em_estoque = telefone comprado com o dinheiro dele e ainda na loja (valor_compra é o quanto está aplicado nele).';

notify pgrst, 'reload schema';
