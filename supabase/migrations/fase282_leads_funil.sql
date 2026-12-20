-- Fase 282: leads dos funis de captação (tráfego pago Instagram/Facebook):
-- /iphone-boleto, /quero-meu-iphone e /troque-seu-iphone. Cada lead também
-- vira (ou reaproveita) cliente + card na etapa "Lead" do CRM; esta tabela
-- guarda as respostas, a atribuição (UTM/fbclid) e o acompanhamento.
create table if not exists leads_funil (
  id uuid primary key default gen_random_uuid(),
  funil text not null check (funil in ('iphone_boleto', 'quero_meu_iphone', 'troque_seu_iphone')),
  nome text not null,
  telefone text not null,
  respostas jsonb not null default '{}'::jsonb,
  qualificado boolean not null default false,
  status text not null default 'novo' check (status in ('novo', 'qualificado', 'aguardando_contato', 'visita_agendada', 'compareceu', 'negociacao', 'venda', 'perdido')),
  responsavel_id uuid references usuarios(id) on delete set null,
  observacoes text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  fbclid text,
  pagina text,
  sessao_uid text,
  cliente_id uuid references clientes(id) on delete set null,
  crm_card_id uuid references crm_cards(id) on delete set null,
  consentimento_em timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_funil_created_at_idx on leads_funil (created_at desc);
create index if not exists leads_funil_telefone_idx on leads_funil (telefone);
create index if not exists leads_funil_status_idx on leads_funil (status);

alter table leads_funil enable row level security;
-- Inserção só pelo servidor (service role, formulário público). Equipe comercial lê e acompanha.
drop policy if exists "leads_funil_staff_select" on leads_funil;
create policy "leads_funil_staff_select" on leads_funil for select using (current_user_cargo() in ('admin', 'gerente', 'vendedor'));
drop policy if exists "leads_funil_staff_update" on leads_funil;
create policy "leads_funil_staff_update" on leads_funil for update using (current_user_cargo() in ('admin', 'gerente', 'vendedor'));
