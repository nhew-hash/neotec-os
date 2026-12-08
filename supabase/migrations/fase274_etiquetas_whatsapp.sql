-- Fase 274 — Etiquetas do WhatsApp Business na Comunicação e no CRM.
--
-- A Bridge (WhatsApp Web) avisa quando uma etiqueta é criada/editada/apagada
-- e quando é colocada/tirada de uma conversa no celular. O Neotec OS guarda
-- o espelho aqui e:
--   * mostra as etiquetas em cada conversa (e filtra por elas) na Comunicação;
--   * cada etiqueta tem uma tag do CRM gêmea (mesmo nome) aplicada no card
--     do cliente;
--   * opcionalmente, colocar a etiqueta move o card para uma etapa do funil.
-- Só acrescenta tabelas (nenhum dado existente muda).
-- Reverter:
--   drop table if exists whatsapp_conversa_etiquetas;
--   drop table if exists whatsapp_etiquetas;

create table if not exists whatsapp_etiquetas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default default_loja_id() references lojas(id),
  externo_id text not null,                 -- id da etiqueta no WhatsApp
  nome text not null,
  cor integer not null default 0,           -- índice de cor do WhatsApp (0 a 19)
  ativa boolean not null default true,      -- false = apagada no WhatsApp
  crm_tag_id uuid references crm_tags(id) on delete set null,
  crm_etapa_id uuid references crm_etapas(id) on delete set null, -- mover card para esta etapa ao etiquetar
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (loja_id, externo_id)
);

create table if not exists whatsapp_conversa_etiquetas (
  conversa_id uuid not null references whatsapp_conversas(id) on delete cascade,
  etiqueta_id uuid not null references whatsapp_etiquetas(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (conversa_id, etiqueta_id)
);
create index if not exists idx_whatsapp_conversa_etiquetas_etiqueta on whatsapp_conversa_etiquetas(etiqueta_id);

drop trigger if exists trg_whatsapp_etiquetas_updated_at on whatsapp_etiquetas;
create trigger trg_whatsapp_etiquetas_updated_at
  before update on whatsapp_etiquetas
  for each row execute function set_updated_at();

alter table whatsapp_etiquetas enable row level security;
alter table whatsapp_conversa_etiquetas enable row level security;

drop policy if exists "whatsapp_etiquetas_staff_all" on whatsapp_etiquetas;
create policy "whatsapp_etiquetas_staff_all" on whatsapp_etiquetas for all
  using (current_user_cargo() in ('admin', 'gerente', 'vendedor') and loja_id = current_user_loja_id());

drop policy if exists "whatsapp_conversa_etiquetas_staff_all" on whatsapp_conversa_etiquetas;
create policy "whatsapp_conversa_etiquetas_staff_all" on whatsapp_conversa_etiquetas for all
  using (exists (
    select 1 from whatsapp_conversas c
    where c.id = conversa_id
      and current_user_cargo() in ('admin', 'gerente', 'vendedor')
      and c.loja_id = current_user_loja_id()
  ));
