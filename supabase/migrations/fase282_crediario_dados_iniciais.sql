-- Fase 282 — Dados iniciais do Crediário Inteligente (informados pelo proprietário em 19/12/2026)
-- Custos = referência do fornecedor (não são preço de venda). Disponibilidade começa
-- "a confirmar": nada é apresentado como em estoque sem confirmação.
-- Modelos sem cotação (iPhone 17 Pro, 18, 18 Pro) ficam preparados, sem custo inventado.
-- A tabela comercial NeoLoc é a do dono, sem recálculo. Já aplicado em produção.
-- Reverter: delete from ci_condicoes where observacao = 'Tabela comercial definida pelo proprietário';
--           delete from ci_aparelhos where created_at::date = date '2026-12-19' and created_by is null;
with dados(tipo, modelo, armazenamento, condicao, garantia, cmin, cmax) as (values
  ('lacrado','iPhone 15','128GB',null,'1 ano Apple',3799,3799),
  ('lacrado','iPhone 16','128GB',null,'1 ano Apple',4599,4599),
  ('lacrado','iPhone 17','256GB',null,'1 ano Apple',5499,5599),
  ('lacrado','iPhone 17 Pro Max','512GB',null,'1 ano Apple',9299,9299),
  ('lacrado','iPhone 18 Pro Max','256GB',null,'1 ano Apple',8899,9130),
  ('lacrado','iPhone 18 Pro Max','512GB',null,'1 ano Apple',10599,10599),
  ('lacrado','iPhone 17 Pro',null,null,'1 ano Apple',null,null),
  ('lacrado','iPhone 18',null,null,'1 ano Apple',null,null),
  ('lacrado','iPhone 18 Pro',null,null,'1 ano Apple',null,null),
  ('seminovo','iPhone 12','64GB',null,null,1099,1099),
  ('seminovo','iPhone 12 Pro Max','128GB',null,null,1699,1699),
  ('seminovo','iPhone 12 Pro Max','512GB',null,null,1749,1749),
  ('seminovo','iPhone 13','128GB',null,null,1650,1650),
  ('seminovo','iPhone 13','256GB',null,null,1799,1799),
  ('seminovo','iPhone 13 Pro','128GB',null,null,2099,2099),
  ('seminovo','iPhone 13 Pro Max','128GB',null,null,2399,2399),
  ('seminovo','iPhone 13 Pro Max','256GB',null,null,2599,2599),
  ('seminovo','iPhone 14','128GB',null,null,1899,1899),
  ('seminovo','iPhone 14 Plus','256GB',null,null,1999,1999),
  ('seminovo','iPhone 14 Pro','256GB',null,null,2499,2499),
  ('seminovo','iPhone 15','128GB',null,null,2399,2399),
  ('seminovo','iPhone 15 Pro','128GB',null,null,2999,3399),
  ('seminovo','iPhone 16 Pro','256GB',null,null,3299,3299),
  ('especial','iPhone 11',null,'Tela e bateria trocadas',null,587,587),
  ('especial','iPhone 13 Pro Max',null,'Com peças genuínas substituídas',null,1599,1599),
  ('especial','iPhone 14',null,'Tela OLED trocada',null,1499,1499)
), ins as (
  insert into ci_aparelhos (tipo, modelo, armazenamento, condicao, garantia, disponibilidade, observacoes)
  select tipo, modelo, armazenamento, condicao, garantia, 'a_confirmar',
    case when cmin is null then 'Modelo preparado: ainda sem cotação de custo.' end
  from dados
  returning id, tipo, modelo, armazenamento, condicao
)
insert into ci_aparelhos_custos (aparelho_id, custo_min, custo_max, data_cotacao, observacao)
select i.id, d.cmin, d.cmax, case when d.cmin is not null then date '2026-12-19' end,
  case when d.cmin is null then 'Sem cotação' else 'Custo de referência enviado pelo fornecedor (não é preço de venda).' end
from ins i join dados d on d.tipo = i.tipo and d.modelo = i.modelo and d.armazenamento is not distinct from i.armazenamento and d.condicao is not distinct from i.condicao;

insert into ci_condicoes (modelo, modalidade, entrada, parcelas, valor_parcela, observacao) values
 ('iPhone 11','neoloc',450,6,300,'Tabela comercial definida pelo proprietário'),
 ('iPhone 12','neoloc',600,6,350,'Tabela comercial definida pelo proprietário'),
 ('iPhone 13','neoloc',900,12,350,'Tabela comercial definida pelo proprietário'),
 ('iPhone 14','neoloc',1200,12,350,'Tabela comercial definida pelo proprietário'),
 ('iPhone 13 Pro Max','neoloc',1600,12,350,'Tabela comercial definida pelo proprietário'),
 ('iPhone 15','neoloc',1600,12,350,'Tabela comercial definida pelo proprietário'),
 ('iPhone 14 Pro Max','neoloc',1900,12,400,'Tabela comercial definida pelo proprietário'),
 ('iPhone 16','neoloc',2500,12,400,'Tabela comercial definida pelo proprietário'),
 ('iPhone 16 Pro Max','neoloc',3000,12,600,'Tabela comercial definida pelo proprietário'),
 ('iPhone 17 Pro Max','neoloc',4000,12,700,'Tabela comercial definida pelo proprietário'),
 ('iPhone 18 Pro Max','neoloc',7000,12,800,'Tabela comercial definida pelo proprietário');
