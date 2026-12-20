-- Fase 285 (aplicada em produção em 20/12/2026): cliente do portal, investidor e indicador não leem dados de outras pessoas pelas views internas.
-- Equipe (admin, gerente, vendedor, tecnico, caixa, vendedor_prostec) e o servidor (service_role / sem JWT) seguem iguais.
-- Cada um continua vendo só o próprio: cashback do cliente, resumo do investidor, indicações do indicador.
create or replace function public.eh_equipe_ou_servidor() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(auth.role(), '') <> 'authenticated'
      or coalesce(current_user_cargo()::text, '') in ('admin','gerente','vendedor','tecnico','caixa','vendedor_prostec');
$$;
revoke execute on function public.eh_equipe_ou_servidor() from public, anon;
grant execute on function public.eh_equipe_ou_servidor() to authenticated, service_role;

create or replace view public.vw_vendas_seguro as
 SELECT id, loja_id, cliente_id, usuario_id, orcamento_id, valor_total, desconto,
    CASE WHEN (current_user_cargo() = 'admin'::cargo_usuario) THEN lucro ELSE NULL::numeric END AS lucro,
    forma_pagamento, status, checklist_aparelho_conferido, checklist_acessorios_recebidos, checklist_garantia_entregue,
    checklist_cliente_confirmou, data_venda, updated_at
   FROM vendas
  WHERE eh_equipe_ou_servidor();

create or replace view public.vw_venda_itens_seguro as
 SELECT id, venda_id, produto_id, aparelho_id, quantidade, valor,
    CASE WHEN (current_user_cargo() = 'admin'::cargo_usuario) THEN custo ELSE NULL::numeric END AS custo
   FROM venda_itens
  WHERE eh_equipe_ou_servidor();

create or replace view public.vw_aparelhos_seguro as
 SELECT id, produto_id, imei, numero_serie, cor, memoria, bateria, condicao, preco_venda,
    CASE WHEN (current_user_cargo() = 'admin'::cargo_usuario) THEN custo ELSE NULL::numeric END AS custo,
    CASE WHEN (current_user_cargo() = 'admin'::cargo_usuario) THEN preco_minimo ELSE NULL::numeric END AS preco_minimo,
    preco_sugerido, fornecedor, origem_entrada, investidor_id, consignacao_id, status, cliente_origem_id, data_entrada,
    updated_at, pecas_substituidas, observacoes, preco_antigo, tela_original, face_id_ok, true_tone_ok, video_url,
    disponivel_loja_virtual, fotos, banco_imagens_grupo_id, cashback_percentual, preco_liquido_desejado,
    mostrar_trade_in, retirar_em, localizacao_estoque
   FROM aparelhos
  WHERE eh_equipe_ou_servidor();

create or replace view public.vw_produtos_seguro as
 SELECT id, categoria, marca, modelo, nome, descricao, preco_venda,
    CASE WHEN (current_user_cargo() = 'admin'::cargo_usuario) THEN custo ELSE NULL::numeric END AS custo,
    estoque_minimo, status, created_at, updated_at, visivel_loja, slug, descricao_loja, preco_antigo, selos_manuais,
    fotos, banco_imagens_grupo_id, cashback_percentual, preco_liquido_desejado, mostrar_trade_in, retirar_em,
    produto_quente, produto_quente_link_ml, produto_quente_conteudo, produto_quente_video_url
   FROM produtos
  WHERE eh_equipe_ou_servidor();

create or replace view public.vw_produtos_saldo as
 SELECT p.id AS produto_id, p.nome, p.categoria,
    COALESCE(sum(CASE WHEN (m.tipo = 'entrada'::tipo_movimento_estoque) THEN m.quantidade ELSE (- m.quantidade) END), (0)::bigint) AS saldo
   FROM (produtos p LEFT JOIN movimentos_estoque m ON ((m.produto_id = p.id)))
  WHERE eh_equipe_ou_servidor()
  GROUP BY p.id, p.nome, p.categoria;

create or replace view public.vw_consignacao_resumo as
 SELECT c.id AS consignacao_id, c.valor_combinado, vi.valor AS valor_venda,
    CASE WHEN (vi.valor IS NOT NULL) THEN (vi.valor - c.valor_combinado) ELSE NULL::numeric END AS lucro
   FROM (consignacoes c LEFT JOIN venda_itens vi ON ((vi.aparelho_id = c.aparelho_id)))
  WHERE eh_equipe_ou_servidor();

create or replace view public.vw_cliente_cashback_saldo as
 SELECT cliente_id,
    COALESCE(sum(CASE WHEN (tipo = 'credito'::tipo_cashback) THEN valor ELSE (- valor) END), (0)::numeric) AS saldo
   FROM cashback
  WHERE ((validade IS NULL) OR (validade >= CURRENT_DATE))
    AND (eh_equipe_ou_servidor() OR cliente_id = current_portal_cliente_id())
  GROUP BY cliente_id;

create or replace view public.vw_investidor_resumo as
 SELECT i.id AS investidor_id, i.nome,
    COALESCE(aportes.total, (0)::numeric) AS capital_investido,
    COALESCE(saques.total, (0)::numeric) AS total_sacado,
    COALESCE(aplicado.total, (0)::numeric) AS capital_aplicado,
    COALESCE(lucro.total, (0)::numeric) AS lucro,
    ((COALESCE(aportes.total, (0)::numeric) - COALESCE(saques.total, (0)::numeric)) - COALESCE(aplicado.total, (0)::numeric)) AS capital_livre,
    CASE WHEN (COALESCE(aportes.total, (0)::numeric) = (0)::numeric) THEN (0)::numeric
         ELSE round(((COALESCE(lucro.total, (0)::numeric) / COALESCE(aportes.total, (0)::numeric)) * (100)::numeric), 2) END AS rentabilidade_pct
   FROM ((((investidores i
     LEFT JOIN ( SELECT investidor_id, sum(valor) AS total FROM investidor_movimentos WHERE (tipo = 'aporte'::tipo_movimento_investidor) GROUP BY investidor_id) aportes ON ((aportes.investidor_id = i.id)))
     LEFT JOIN ( SELECT investidor_id, sum(valor) AS total FROM investidor_movimentos WHERE (tipo = 'saque'::tipo_movimento_investidor) GROUP BY investidor_id) saques ON ((saques.investidor_id = i.id)))
     LEFT JOIN ( SELECT investidor_id, sum(custo) AS total FROM aparelhos WHERE ((investidor_id IS NOT NULL) AND (status <> 'vendido'::status_aparelho)) GROUP BY investidor_id) aplicado ON ((aplicado.investidor_id = i.id)))
     LEFT JOIN ( SELECT a.investidor_id, sum((vi.valor - vi.custo)) AS total FROM (aparelhos a JOIN venda_itens vi ON ((vi.aparelho_id = a.id))) WHERE (a.investidor_id IS NOT NULL) GROUP BY a.investidor_id) lucro ON ((lucro.investidor_id = i.id)))
  WHERE (eh_equipe_ou_servidor() OR i.id = current_user_investidor_id());

create or replace view public.vw_indicacoes_do_indicador as
 SELECT 'venda'::text AS tipo, v.id AS origem_id, v.indicador_id, cl.nome AS cliente_nome, v.valor_total AS valor, (v.status)::text AS status, v.data_venda AS data
   FROM (vendas v JOIN clientes cl ON ((cl.id = v.cliente_id)))
  WHERE (v.indicador_id IS NOT NULL) AND (eh_equipe_ou_servidor() OR v.indicador_id = current_user_indicador_id())
UNION ALL
 SELECT 'os'::text AS tipo, os.id AS origem_id, os.indicador_id, cl.nome AS cliente_nome, os.valor, (os.status)::text AS status, os.data_entrada AS data
   FROM (ordens_servico os JOIN clientes cl ON ((cl.id = os.cliente_id)))
  WHERE (os.indicador_id IS NOT NULL) AND (eh_equipe_ou_servidor() OR os.indicador_id = current_user_indicador_id());

revoke select on public.vw_vendas_seguro, public.vw_venda_itens_seguro, public.vw_cliente_cashback_saldo,
  public.vw_investidor_resumo, public.vw_consignacao_resumo, public.vw_indicacoes_do_indicador,
  public.vw_aparelhos_seguro, public.vw_produtos_seguro, public.vw_produtos_saldo from anon;
