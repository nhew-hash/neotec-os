-- ============================================================================
-- NEOTEC OS — FASE 277: seminovos SOB ENCOMENDA (pedido do dono, 12/2026)
--
-- Quando não tem unidade do modelo (nem na loja nem em fornecedor), o site
-- ficava vazio. Agora alguns modelos ficam "sob encomenda": chega em 2 dias,
-- com um preço base ("a partir de"). O cliente reserva pelo carrinho como
-- sempre (pagamento na entrega/retirada).
--
-- Preços iniciais = mediana do custo nas listas de fornecedor (armazenamento
-- de entrada) + regra de lucro da Fase 275, arredondado pra ...49/...99.
-- São sugestão: o dono ajusta em Estoque → Sob encomenda.
-- Reverter: drop function listar_encomendas_produto; drop table seminovos_encomenda;
--           e recriar listar_produtos_loja/buscar_produto_loja da Fase 69/70.
-- ============================================================================

create table if not exists seminovos_encomenda (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default default_loja_id() references lojas(id),
  produto_id uuid not null references produtos(id) on delete cascade,
  modelo text not null,
  armazenamento_gb integer,
  preco_base numeric(12,2),
  prazo_dias integer not null default 2 check (prazo_dias between 1 and 30),
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_seminovos_encomenda_modelo
  on seminovos_encomenda (loja_id, produto_id, coalesce(armazenamento_gb, 0));

drop trigger if exists trg_seminovos_encomenda_updated_at on seminovos_encomenda;
create trigger trg_seminovos_encomenda_updated_at
  before update on seminovos_encomenda
  for each row execute function set_updated_at();

alter table seminovos_encomenda enable row level security;
drop policy if exists "seminovos_encomenda_staff_all" on seminovos_encomenda;
create policy "seminovos_encomenda_staff_all" on seminovos_encomenda for all
  using (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id())
  with check (current_user_cargo() in ('admin', 'gerente') and loja_id = current_user_loja_id());

-- Vitrine pública: só o que está ativo e com preço.
create or replace function listar_encomendas_produto(p_produto_id uuid)
returns table (id uuid, modelo text, armazenamento_gb integer, preco_base numeric, prazo_dias integer)
language sql stable security definer set search_path = public as $$
  select e.id, e.modelo, e.armazenamento_gb, e.preco_base, e.prazo_dias
  from seminovos_encomenda e
  where e.produto_id = p_produto_id and e.ativo and e.preco_base > 0
  order by e.ordem, e.armazenamento_gb nulls first;
$$;
grant execute on function listar_encomendas_produto(uuid) to anon, authenticated;

-- Modelo sob encomenda continua aparecendo no site mesmo sem unidade
-- (antes sumia quando o estoque zerava), com o preço base como "a partir de".
create or replace function public.listar_produtos_loja()
 returns table(id uuid, categoria text, marca text, modelo text, nome text, descricao_loja text, preco_venda numeric, preco_antigo numeric, selos_manuais text[], slug text, fotos text[], mostrar_trade_in boolean, produto_quente boolean, produto_quente_conteudo jsonb, produto_quente_video_url text)
 language sql stable security definer set search_path to 'public'
as $function$
  select
    p.id, p.categoria, p.marca, p.modelo, p.nome, p.descricao_loja,
    coalesce(
      p.preco_venda,
      (select min(a.preco_venda) from aparelhos a where a.produto_id = p.id and a.status = 'disponivel' and a.disponivel_loja_virtual = true),
      (select min(e.preco_base) from seminovos_encomenda e where e.produto_id = p.id and e.ativo and e.preco_base > 0)
    ) as preco_venda,
    p.preco_antigo, p.selos_manuais, p.slug,
    case
      when p.banco_imagens_grupo_id is not null and exists (select 1 from banco_imagens_fotos f where f.grupo_id = p.banco_imagens_grupo_id)
        then (
          select array_agg(f.url order by (case when f.ordem = 0 then 0 when f.tipo = 'cenario' then 1 else 2 end), f.ordem)
          from banco_imagens_fotos f where f.grupo_id = p.banco_imagens_grupo_id
        )
      else p.fotos
    end as fotos,
    p.mostrar_trade_in, p.produto_quente, p.produto_quente_conteudo, p.produto_quente_video_url
  from produtos p
  where p.status = 'ativo'
    and (p.visivel_loja = true
         or exists (select 1 from seminovos_encomenda e where e.produto_id = p.id and e.ativo and e.preco_base > 0));
$function$;

create or replace function public.buscar_produto_loja(p_slug text)
 returns table(id uuid, categoria text, marca text, modelo text, nome text, descricao_loja text, preco_venda numeric, preco_antigo numeric, selos_manuais text[], slug text, fotos text[], mostrar_trade_in boolean, produto_quente boolean, produto_quente_conteudo jsonb, produto_quente_video_url text)
 language sql stable security definer set search_path to 'public'
as $function$
  select l.* from listar_produtos_loja() l where l.slug = p_slug;
$function$;

-- Modelos pedidos pelo dono, ligados ao produto do site daquele modelo
-- (quando há duplicado, o que está visível / tem mais unidades).
insert into seminovos_encomenda (produto_id, modelo, armazenamento_gb, preco_base, ativo, ordem)
select prod.id, v.modelo, v.gb, v.preco, v.preco is not null, v.ordem
from (values
  ('iPhone 11',          64, null::numeric, 1),
  ('iPhone 12',          64, 1549, 2),
  ('iPhone 13',         128, 2149, 3),
  ('iPhone 13 Pro Max', 128, 2949, 4),
  ('iPhone 14',         128, 2499, 5),
  ('iPhone 14 Pro Max', 128, 3549, 6),
  ('iPhone 15',         128, 2899, 7),
  ('iPhone 15 Pro Max', 256, 4399, 8),
  ('iPhone 16',         128, 3949, 9),
  ('iPhone 16 Pro',     128, 4449, 10),
  ('iPhone 16 Pro Max', 256, 5299, 11),
  ('iPhone 17',         256, 4899, 12),
  ('iPhone 17 Pro',     256, 6699, 13),
  ('iPhone 17 Pro Max', 256, 7099, 14)
) as v(modelo, gb, preco, ordem)
cross join lateral (
  select p.id from produtos p
  where lower(p.nome) = lower(v.modelo) and p.status = 'ativo'
  order by p.visivel_loja desc,
           (select count(*) from aparelhos a where a.produto_id = p.id and a.status = 'disponivel') desc,
           p.created_at
  limit 1
) prod
on conflict do nothing;

notify pgrst, 'reload schema';
