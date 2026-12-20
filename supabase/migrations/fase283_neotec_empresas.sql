-- Fase 283: campanha NEOTEC EMPRESAS (12 anúncios, um por instituição de Araguari).
-- Guarda a ORIGEM PUBLICITÁRIA do lead (de qual anúncio veio), os ids do Meta
-- (campanha/conjunto/anúncio) e a primeira visita, e leva a origem até o card do CRM.
-- A instituição NÃO é comprovação de vínculo: `vinculo_instituicao` é só a resposta
-- opcional da pessoa ("Você trabalha ou estuda nesta instituição?").
-- Idempotente.

alter table leads_funil add column if not exists instituicao text;
alter table leads_funil add column if not exists vinculo_instituicao text;
alter table leads_funil add column if not exists meta_campaign_id text;
alter table leads_funil add column if not exists meta_adset_id text;
alter table leads_funil add column if not exists meta_ad_id text;
alter table leads_funil add column if not exists primeira_visita_em timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'leads_funil_vinculo_instituicao_check') then
    alter table leads_funil add constraint leads_funil_vinculo_instituicao_check
      check (vinculo_instituicao is null or vinculo_instituicao in ('trabalho', 'estudo', 'ambos', 'outro'));
  end if;
end $$;

create index if not exists leads_funil_instituicao_idx on leads_funil (instituicao) where instituicao is not null;
create index if not exists leads_funil_utm_campaign_idx on leads_funil (utm_campaign, created_at desc);

-- Origem na negociação (card do CRM).
alter table crm_cards add column if not exists campanha_origem text;
alter table crm_cards add column if not exists instituicao_origem text;
create index if not exists crm_cards_campanha_origem_idx on crm_cards (campanha_origem) where campanha_origem is not null;

-- Evento interno "começou a preencher o funil" (painel: cadastros iniciados).
alter type tipo_evento_loja add value if not exists 'funil_inicio';

-- Visitas por campanha/anúncio (painel).
create index if not exists loja_sessoes_utm_campaign_idx on loja_sessoes (utm_campaign, criado_em desc) where utm_campaign is not null;

-- Venda concluída ligada ao lead (associação automática no PDV, Fase 283).
alter table leads_funil add column if not exists venda_id uuid references vendas(id) on delete set null;
alter table leads_funil add column if not exists venda_em timestamptz;
create index if not exists leads_funil_cliente_idx on leads_funil (cliente_id) where cliente_id is not null;
