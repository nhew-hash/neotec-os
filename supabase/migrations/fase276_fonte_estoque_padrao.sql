-- ============================================================================
-- NEOTEC OS — FASE 276: estoque padrão e formato de lista por fonte
--  * estoque_padrao: onde ficam os aparelhos quando a lista não diz
--    (Goat já manda "UDI"/"ARI" na linha; Realeza não manda nada).
--  * formato_lista: fornecedor NOVO reaproveita o leitor da Goat ou da
--    Realeza sem precisar de código novo (null = o próprio fornecedor).
-- ============================================================================

alter table import_fontes add column if not exists estoque_padrao text;
alter table import_fontes add column if not exists formato_lista text;
alter table import_fontes drop constraint if exists import_fontes_formato_lista_check;
alter table import_fontes add constraint import_fontes_formato_lista_check
  check (formato_lista is null or formato_lista in ('goat', 'realeza'));

-- Realeza: estoque em Uberlândia (UDI).
update import_fontes set estoque_padrao = 'UDI' where fornecedor = 'realeza' and estoque_padrao is null;

-- Os itens já ativos da Realeza ganham a mesma cidade, senão a próxima
-- lista acharia que TODOS mudaram (a cidade faz parte da identidade do
-- seminovo) e trocaria o estoque inteiro de uma vez.
update import_itens_ativos
   set cidade = 'UDI', chave_identidade = regexp_replace(chave_identidade, '\|-$', '|UDI')
 where fornecedor = 'realeza' and condicao = 'Seminovo' and cidade is null;
update aparelhos set observacoes = 'Origem: UDI'
 where fornecedor = 'realeza' and origem_entrada = 'fornecedor' and observacoes is null;

notify pgrst, 'reload schema';
