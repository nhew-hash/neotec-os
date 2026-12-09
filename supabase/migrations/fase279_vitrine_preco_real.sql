-- ============================================================================
-- NEOTEC OS — FASE 279: preço da vitrine = o das unidades de verdade
--  * O card do modelo mostrava primeiro `produtos.preco_venda` (preço fixo
--    antigo, ex.: iPhone 13 a 2199 com unidades a 2149; 17 Pro a 8600 com a
--    unidade já fora). Agora: menor preço das unidades à venda > preço base
--    da encomenda > preço do produto (perfume/acessório, que não têm unidade).
--  * iPhone seminovo sem unidade à venda e sem encomenda não aparece, e
--    nenhum produto aparece sem preço.
-- ============================================================================
create or replace function public.listar_produtos_loja()
 returns table(id uuid, categoria text, marca text, modelo text, nome text, descricao_loja text, preco_venda numeric, preco_antigo numeric, selos_manuais text[], slug text, fotos text[], mostrar_trade_in boolean, produto_quente boolean, produto_quente_conteudo jsonb, produto_quente_video_url text)
 language sql stable security definer set search_path to 'public'
as $function$
  with base as (
    select p.*,
      (select min(a.preco_venda) from aparelhos a where a.produto_id = p.id and a.status = 'disponivel' and a.disponivel_loja_virtual = true and a.preco_venda > 0) as preco_unidades,
      (select min(e.preco_base) from seminovos_encomenda e where e.produto_id = p.id and e.ativo and e.preco_base > 0) as preco_encomenda
    from produtos p
    where p.status = 'ativo'
  )
  select
    b.id, b.categoria, b.marca, b.modelo, b.nome, b.descricao_loja,
    coalesce(b.preco_unidades, b.preco_encomenda, b.preco_venda) as preco_venda,
    b.preco_antigo, b.selos_manuais, b.slug,
    case
      when b.banco_imagens_grupo_id is not null and exists (select 1 from banco_imagens_fotos f where f.grupo_id = b.banco_imagens_grupo_id)
        then (
          select array_agg(f.url order by (case when f.ordem = 0 then 0 when f.tipo = 'cenario' then 1 else 2 end), f.ordem)
          from banco_imagens_fotos f where f.grupo_id = b.banco_imagens_grupo_id
        )
      else b.fotos
    end as fotos,
    b.mostrar_trade_in, b.produto_quente, b.produto_quente_conteudo, b.produto_quente_video_url
  from base b
  where (b.visivel_loja = true or b.preco_encomenda is not null)
    and (b.categoria::text <> 'iphone' or b.preco_unidades is not null or b.preco_encomenda is not null)
    and coalesce(b.preco_unidades, b.preco_encomenda, b.preco_venda) > 0;
$function$;
notify pgrst, 'reload schema';
