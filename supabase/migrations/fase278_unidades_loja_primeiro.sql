-- ============================================================================
-- NEOTEC OS — FASE 278: aparelho que está NA LOJA aparece primeiro no site
-- (pedido do dono). A vitrine passa a devolver `na_loja` e ordena por ela.
-- ============================================================================
drop function if exists public.listar_aparelhos_disponiveis_loja(uuid);
create function public.listar_aparelhos_disponiveis_loja(p_produto_id uuid)
 returns table(id uuid, cor text, memoria text, condicao text, bateria integer, preco_venda numeric, pecas_substituidas text[], observacoes text, fotos text[], na_loja boolean)
 language sql stable security definer set search_path to 'public'
as $function$
  select
    a.id, a.cor, a.memoria, a.condicao, a.bateria, a.preco_venda, a.pecas_substituidas, a.observacoes,
    case
      when a.banco_imagens_grupo_id is not null and exists (select 1 from banco_imagens_fotos f where f.grupo_id = a.banco_imagens_grupo_id)
        then (
          select array_agg(f.url order by (case when f.ordem = 0 then 0 when f.tipo = 'cenario' then 1 else 2 end), f.ordem)
          from banco_imagens_fotos f where f.grupo_id = a.banco_imagens_grupo_id
        )
      else a.fotos
    end as fotos,
    coalesce(a.localizacao_estoque, 'loja_fisica') <> 'fornecedor' as na_loja
  from aparelhos a
  join produtos p on p.id = a.produto_id
  where a.produto_id = p_produto_id and a.status = 'disponivel' and a.disponivel_loja_virtual = true
  order by (coalesce(a.localizacao_estoque, 'loja_fisica') <> 'fornecedor') desc, a.preco_venda;
$function$;
grant execute on function public.listar_aparelhos_disponiveis_loja(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
