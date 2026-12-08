-- Fase 273 — Maquininha até 18x: a venda do PDV passa a guardar em quantas
-- vezes foi passado no crédito e quanto foi cobrado na maquininha.
-- Só acrescenta colunas (nenhum dado muda). As taxas de 13x a 18x são
-- cadastradas pela tela Configurações → Financeiro → Parcelamento.
-- Reverter:
--   alter table vendas drop column if exists parcelas;
--   alter table vendas drop column if exists valor_cobrado_cartao;
alter table vendas add column if not exists parcelas integer
  check (parcelas is null or (parcelas between 1 and 18));
alter table vendas add column if not exists valor_cobrado_cartao numeric(12,2);
comment on column vendas.parcelas is 'Crédito: em quantas vezes passou na maquininha (1 a 18).';
comment on column vendas.valor_cobrado_cartao is 'Crédito: valor total passado na maquininha (com a taxa da parcela, calculado pelo motor de precificação).';
