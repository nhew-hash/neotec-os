-- Fase 280: "sem juros até Nx". No modo embutir_juros, o preço de
-- vitrine embute só a taxa da maior parcela até N (padrão 12x). As
-- parcelas acima de N continuam disponíveis, mas com juros repassados
-- ao cliente — antes, cadastrar 13x-18x embutia a taxa de 18x em
-- todos os preços da loja.
alter table configuracoes_precificacao
  add column if not exists parcelas_sem_juros_ate smallint not null default 12
  check (parcelas_sem_juros_ate between 1 and 18);

drop function if exists obter_config_precificacao_publico();
create function obter_config_precificacao_publico()
returns table (modo_juros text, desconto_pix_percentual numeric, parcelas_sem_juros_ate smallint)
language sql stable security definer set search_path = public
as $$ select modo_juros, desconto_pix_percentual, parcelas_sem_juros_ate from configuracoes_precificacao limit 1; $$;
grant execute on function obter_config_precificacao_publico() to anon, authenticated;
