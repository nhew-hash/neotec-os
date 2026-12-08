-- ============================================================================
-- NEOTEC OS — FASE 275: regra de lucro pra mais rotatividade (pedido do dono)
--   iPhone de lista: custo até R$3.000 → +R$350 ; acima → +R$450
--   Perfumes (qualquer subcategoria de perfumaria) → +R$230
-- Os preços de venda são recalculados na próxima lista de cada fornecedor.
-- ============================================================================

delete from regras_lucro_faixas where regra_id in (
  select id from regras_lucro where nome = 'iPhone - faixa por valor (base import)'
);
insert into regras_lucro_faixas (regra_id, valor_ate, lucro, ordem)
select id, v.valor_ate, v.lucro, v.ordem
from regras_lucro, (values (3000::numeric, 350::numeric, 0), (null::numeric, 450::numeric, 1)) as v(valor_ate, lucro, ordem)
where nome = 'iPhone - faixa por valor (base import)';

update import_margem_categoria set valor_fixo = 230, percentual = null, regra_lucro_id = null
 where categoria_slug = 'perfumaria_perfumes_arabes';
insert into import_margem_categoria (categoria_slug, condicao, valor_fixo)
values ('perfumaria', '', 230)
on conflict (categoria_slug, condicao) do update set valor_fixo = 230, percentual = null, regra_lucro_id = null;
