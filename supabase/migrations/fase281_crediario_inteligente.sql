-- Fase 281 — Crediário Inteligente Neotec (NeoLoc + Parcelex)
--
-- Só ACRESCENTA tabelas (prefixo ci_) e amplia uma checagem; nada existente é
-- apagado nem alterado. O crediário anterior (crediario_*, fiadores, pré-análises,
-- contratos, NeoLoc) continua funcionando.
--
-- Acesso:
--  - Aparelhos e condições: equipe comercial lê; condições só o ADMIN altera
--    (com histórico); custos de aquisição só admin/gerente.
--  - Atendimentos: admin/gerente veem todos da loja; vendedor vê e mexe só nos seus;
--    técnico/caixa não têm acesso.
--  - Financeiro e recebimentos: só admin/gerente.
--
-- Reverter (apaga só o que esta fase criou):
--   drop table if exists ci_recebimentos, ci_financeiro, ci_eventos, ci_atendimentos,
--     ci_condicoes, ci_aparelhos_custos, ci_aparelhos, ci_auditoria cascade;
--   drop function if exists ci_auditar();
--   alter table capturas_celular drop constraint if exists capturas_celular_contexto_tipo_check;
--   alter table capturas_celular add constraint capturas_celular_contexto_tipo_check check (contexto_tipo in ('os','trade_in','aparelho'));

-- ---------------------------------------------------------------------------
-- Auditoria (condições comerciais e custos)
-- ---------------------------------------------------------------------------
create table if not exists ci_auditoria (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro_id uuid not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  usuario_id uuid default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists idx_ci_auditoria_registro on ci_auditoria(tabela, registro_id, em desc);
alter table ci_auditoria enable row level security;
create policy "ci_auditoria_gestao_leitura" on ci_auditoria for select
  using (current_user_cargo() in ('admin', 'gerente'));

create or replace function ci_auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into ci_auditoria (tabela, registro_id, acao, antes, depois)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then old.id else new.id end)::uuid, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;
revoke all on function ci_auditar() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Aparelhos do crediário (lacrados, seminovos, especiais)
-- ---------------------------------------------------------------------------
create table if not exists ci_aparelhos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default default_loja_id(),
  tipo text not null check (tipo in ('lacrado', 'seminovo', 'especial')),
  modelo text not null,
  armazenamento text,
  cor text,
  -- null = condição original. Ex.: "Tela e bateria trocadas" (nunca misturar com original).
  condicao text,
  bateria_saude integer check (bateria_saude between 0 and 100),
  disponibilidade text not null default 'a_confirmar'
    check (disponibilidade in ('em_estoque', 'sob_encomenda', 'a_confirmar', 'indisponivel')),
  prazo_reposicao_dias integer check (prazo_reposicao_dias >= 0),
  garantia text,
  -- Preço de venda à vista (opcional): só para comparar com o limite da Parcelex.
  preco_venda numeric(12,2) check (preco_venda > 0),
  aparelho_estoque_id uuid references aparelhos(id) on delete set null,
  observacoes text,
  ativo boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ci_aparelhos_modelo on ci_aparelhos(loja_id, lower(modelo)) where ativo;
alter table ci_aparelhos enable row level security;
create policy "ci_aparelhos_equipe_leitura" on ci_aparelhos for select
  using (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente', 'vendedor'));
create policy "ci_aparelhos_gestao_escrita" on ci_aparelhos for all
  using (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente'))
  with check (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente'));

-- Custo de aquisição fica separado: o vendedor nunca recebe esse dado.
create table if not exists ci_aparelhos_custos (
  aparelho_id uuid primary key references ci_aparelhos(id) on delete cascade,
  id uuid not null default gen_random_uuid() unique,
  custo_min numeric(12,2) check (custo_min >= 0),
  custo_max numeric(12,2) check (custo_max >= 0),
  fornecedor text,
  data_cotacao date,
  observacao text,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  check (custo_max is null or custo_min is null or custo_max >= custo_min)
);
alter table ci_aparelhos_custos enable row level security;
create policy "ci_custos_gestao" on ci_aparelhos_custos for all
  using (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_aparelhos a where a.id = aparelho_id and a.loja_id = current_user_loja_id()))
  with check (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_aparelhos a where a.id = aparelho_id and a.loja_id = current_user_loja_id()));
create trigger trg_ci_custos_auditoria after insert or update or delete on ci_aparelhos_custos
  for each row execute function ci_auditar();

-- ---------------------------------------------------------------------------
-- Tabela comercial (definida pelo dono; independente do custo)
-- ---------------------------------------------------------------------------
create table if not exists ci_condicoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null default default_loja_id(),
  modelo text not null, -- "iPhone 13" vale para todos os armazenamentos desse modelo
  modalidade text not null default 'neoloc' check (modalidade in ('neoloc', 'parcelex')),
  entrada numeric(12,2) not null check (entrada >= 0),
  parcelas integer not null check (parcelas between 1 and 48),
  valor_parcela numeric(12,2) not null check (valor_parcela > 0),
  ativo boolean not null default true,
  vigente_desde timestamptz not null default now(),
  observacao text,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_ci_condicoes_modelo on ci_condicoes(loja_id, modalidade, lower(modelo)) where ativo;
alter table ci_condicoes enable row level security;
create policy "ci_condicoes_equipe_leitura" on ci_condicoes for select
  using (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente', 'vendedor'));
create policy "ci_condicoes_admin_escrita" on ci_condicoes for all
  using (loja_id = current_user_loja_id() and current_user_cargo() = 'admin')
  with check (loja_id = current_user_loja_id() and current_user_cargo() = 'admin');
create trigger trg_ci_condicoes_auditoria after insert or update or delete on ci_condicoes
  for each row execute function ci_auditar();

-- ---------------------------------------------------------------------------
-- Atendimento (simulação → análise → contrato → entrega)
-- ---------------------------------------------------------------------------
create table if not exists ci_atendimentos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  loja_id uuid not null default default_loja_id(),
  cliente_id uuid not null references clientes(id),
  vendedor_id uuid not null default auth.uid() references usuarios(id),
  status text not null default 'atendimento_iniciado' check (status in (
    'atendimento_iniciado', 'cadastro_incompleto', 'aguardando_escolha_proposta', 'simulacao_concluida',
    'aguardando_autorizacao', 'analise_em_andamento', 'aprovado', 'recusado', 'aguardando_escolha_modalidade',
    'aguardando_pagamento', 'aguardando_assinatura', 'contrato_assinado', 'aguardando_compra_aparelho',
    'aparelho_encomendado', 'aparelho_recebido', 'aguardando_retirada', 'aguardando_entrega_usado',
    'venda_concluida', 'cancelado')),
  -- Perfil
  carteira_assinada boolean,
  profissao text,
  renda_mensal numeric(12,2),
  observacoes text,
  -- Poder de compra
  entrada_dinheiro numeric(12,2) not null default 0 check (entrada_dinheiro >= 0),
  tem_usado boolean not null default false,
  usado jsonb, -- marca, modelo, armazenamento, cor, bateria, tela, carcaça, face id, câmeras, IMEI, observações
  usado_valor numeric(12,2) not null default 0 check (usado_valor >= 0),
  usado_avaliacao_id uuid references avaliacoes_trade_in(id) on delete set null,
  composicao_entrada text check (composicao_entrada in ('dinheiro_e_usado', 'somente_usado', 'somente_dinheiro', 'sem_entrada')),
  capacidade_mensal numeric(12,2) check (capacidade_mensal >= 0),
  -- Proposta escolhida (cópia da condição vigente: mudar a tabela depois não muda este atendimento)
  modalidade text check (modalidade in ('neoloc', 'parcelex')),
  aparelho_ci_id uuid references ci_aparelhos(id) on delete set null,
  aparelho_descricao text,
  condicao_snapshot jsonb,
  exige_primeira_parcela boolean not null default false,
  -- Consentimento LGPD para consulta de crédito (o cliente aceita pelo link)
  consentimento_token uuid not null default gen_random_uuid() unique,
  consentimento_texto_versao text,
  consentimento_aceito_em timestamptz,
  consentimento_recusado_em timestamptz,
  consentimento_ip text,
  consentimento_user_agent text,
  -- Parcelex: retorno REAL da plataforma, registrado por quem consultou (sem integração automática ainda)
  parcelex_resultado text check (parcelex_resultado in ('aprovado', 'recusado', 'pendente')),
  parcelex_limite numeric(12,2),
  parcelex_entrada_exigida numeric(12,2),
  parcelex_parcelas integer,
  parcelex_valor_parcela numeric(12,2),
  parcelex_referencia text,
  parcelex_observacao text,
  parcelex_registrado_por uuid references usuarios(id),
  parcelex_registrado_em timestamptz,
  -- NeoLoc: aprovação interna (gerência)
  neoloc_resultado text check (neoloc_resultado in ('aprovado', 'recusado')),
  neoloc_decidido_por uuid references usuarios(id),
  neoloc_decidido_em timestamptz,
  neoloc_motivo text,
  -- Contrato
  contrato_id uuid references contratos(id) on delete set null,
  contrato_status text not null default 'nao_gerado' check (contrato_status in ('nao_gerado', 'enviado', 'assinado', 'recusado')),
  contrato_referencia text,
  contrato_enviado_em timestamptz,
  contrato_assinado_em timestamptz,
  contrato_documento_url text,
  -- Aparelho novo: estoque / encomenda
  aparelho_situacao text check (aparelho_situacao in ('em_estoque', 'reservado', 'aguardando_fornecedor', 'encomendado', 'recebido', 'entregue')),
  aparelho_estoque_id uuid references aparelhos(id) on delete set null,
  fornecedor text,
  pedido_em date,
  previsao_chegada date,
  encomenda_responsavel_id uuid references usuarios(id),
  encomenda_obs text,
  aparelho_recebido_em timestamptz,
  -- Aparelho usado: conferência na entrega (nunca "recebido" antes da entrega física)
  usado_conferido_em timestamptz,
  usado_conferido_por uuid references usuarios(id),
  usado_imei_conferido text,
  usado_divergencia text,
  usado_recebido_em timestamptz,
  usado_estoque_id uuid references aparelhos(id) on delete set null,
  -- Entrega
  entregue_em timestamptz,
  termo_entrega_assinado boolean not null default false,
  cancelado_motivo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ci_atendimentos_status on ci_atendimentos(loja_id, status, updated_at desc);
create index if not exists idx_ci_atendimentos_vendedor on ci_atendimentos(vendedor_id, updated_at desc);
create index if not exists idx_ci_atendimentos_cliente on ci_atendimentos(cliente_id);
-- Um atendimento em aberto por cliente: duas simulações ao mesmo tempo para o mesmo CPF
-- caem no mesmo atendimento em vez de duplicar.
create unique index if not exists uq_ci_atendimento_aberto_cliente on ci_atendimentos(cliente_id)
  where status not in ('venda_concluida', 'cancelado', 'recusado');
alter table ci_atendimentos enable row level security;
create policy "ci_atendimentos_gestao" on ci_atendimentos for all
  using (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente'))
  with check (loja_id = current_user_loja_id() and current_user_cargo() in ('admin', 'gerente'));
create policy "ci_atendimentos_vendedor_proprios" on ci_atendimentos for all
  using (loja_id = current_user_loja_id() and current_user_cargo() = 'vendedor' and vendedor_id = auth.uid())
  with check (loja_id = current_user_loja_id() and current_user_cargo() = 'vendedor' and vendedor_id = auth.uid());

-- Linha do tempo (quem fez o quê, quando)
create table if not exists ci_eventos (
  id bigint generated always as identity primary key,
  atendimento_id uuid not null references ci_atendimentos(id) on delete cascade,
  tipo text not null,
  status_de text,
  status_para text,
  descricao text not null,
  dados jsonb,
  usuario_id uuid references usuarios(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists idx_ci_eventos_atendimento on ci_eventos(atendimento_id, criado_em);
alter table ci_eventos enable row level security;
create policy "ci_eventos_leitura" on ci_eventos for select
  using (exists (select 1 from ci_atendimentos a where a.id = atendimento_id));
create policy "ci_eventos_insercao" on ci_eventos for insert
  with check (exists (select 1 from ci_atendimentos a where a.id = atendimento_id));

-- ---------------------------------------------------------------------------
-- Financeiro (só gestão)
-- ---------------------------------------------------------------------------
create table if not exists ci_financeiro (
  atendimento_id uuid primary key references ci_atendimentos(id) on delete cascade,
  custo_real numeric(12,2) check (custo_real >= 0),
  banco text,
  observacao text,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table ci_financeiro enable row level security;
create policy "ci_financeiro_gestao" on ci_financeiro for all
  using (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_atendimentos a where a.id = atendimento_id))
  with check (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_atendimentos a where a.id = atendimento_id));

-- Cada entrada de dinheiro separada pela natureza. "Previsto" ≠ recebido: só conta
-- na recuperação depois de confirmado; antecipação conta pelo líquido (bruto − taxa).
create table if not exists ci_recebimentos (
  id uuid primary key default gen_random_uuid(),
  atendimento_id uuid not null references ci_atendimentos(id) on delete cascade,
  natureza text not null check (natureza in ('entrada_dinheiro', 'primeira_parcela', 'parcela', 'antecipacao', 'outro')),
  valor_bruto numeric(12,2) not null check (valor_bruto > 0),
  taxa numeric(12,2) not null default 0 check (taxa >= 0),
  previsto_para date,
  confirmado boolean not null default false,
  confirmado_em timestamptz,
  confirmado_por uuid references usuarios(id),
  observacao text,
  criado_por uuid default auth.uid() references usuarios(id),
  criado_em timestamptz not null default now(),
  check (taxa <= valor_bruto),
  check ((confirmado and confirmado_em is not null) or (not confirmado))
);
create index if not exists idx_ci_recebimentos_atendimento on ci_recebimentos(atendimento_id);
alter table ci_recebimentos enable row level security;
create policy "ci_recebimentos_gestao" on ci_recebimentos for all
  using (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_atendimentos a where a.id = atendimento_id))
  with check (current_user_cargo() in ('admin', 'gerente') and exists (select 1 from ci_atendimentos a where a.id = atendimento_id));
create trigger trg_ci_recebimentos_auditoria after insert or update or delete on ci_recebimentos
  for each row execute function ci_auditar();

-- Fotos do usado pelo celular (mesmo fluxo da OS/troca)
alter table capturas_celular drop constraint if exists capturas_celular_contexto_tipo_check;
alter table capturas_celular add constraint capturas_celular_contexto_tipo_check
  check (contexto_tipo in ('os', 'trade_in', 'aparelho', 'crediario'));
