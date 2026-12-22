-- Fase 284 (aplicada em produção em 20/12/2026): tranca o que visitante sem login (chave pública) conseguia ler/chamar. Não apaga nada.
alter table public.bkp_crm_cards_20261208 enable row level security;
alter table public.bkp_crm_followups_20261208 enable row level security;
alter table public.bkp_whatsapp_conversas_20261208 enable row level security;
revoke all on public.bkp_crm_cards_20261208, public.bkp_crm_followups_20261208, public.bkp_whatsapp_conversas_20261208 from anon, authenticated;

revoke select on public.vw_vendas_seguro, public.vw_venda_itens_seguro, public.vw_cliente_cashback_saldo,
  public.vw_investidor_resumo, public.vw_consignacao_resumo, public.vw_indicacoes_do_indicador,
  public.vw_aparelhos_seguro, public.vw_produtos_seguro, public.vw_produtos_saldo from anon;

do $$
declare f text;
begin
  foreach f in array array[
    'public.registrar_lancamento_financeiro(tipo_financeiro,text,numeric,origem_financeiro,uuid,uuid)',
    'public.registrar_auditoria(text,uuid,text,jsonb)',
    'public.registrar_evento_timeline(uuid,tipo_evento_timeline,text,text,text,uuid,uuid,uuid)',
    'public.registrar_evento_whatsapp(uuid,evento_whatsapp,text,jsonb,uuid)',
    'public.atualizar_checklist_venda(uuid,boolean,boolean,boolean,boolean)',
    'public.obter_custo_produto(uuid,uuid)',
    'public.percentual_desconto_permitido()',
    'public.incrementar_mensagens_hoje_whatsapp_web()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

alter function public.default_loja_id() set search_path = public, pg_temp;
alter function public.set_updated_at() set search_path = public, pg_temp;
alter function public.gerar_numero_os() set search_path = public, pg_temp;
alter function public.trg_fn_crm_card_mudou_etapa() set search_path = public, pg_temp;
alter function public.gerar_slug_produto_automatico() set search_path = public, pg_temp;
alter function public.gerar_numero_contrato() set search_path = public, pg_temp;
alter function public.achadinhos_candidatos_touch() set search_path = public, pg_temp;
alter function public.trg_checklist_tarefa_campos_protegidos() set search_path = public, pg_temp;
