-- Fase 281: toda mensagem que chega de um grupo de fornecedor ATIVO fica
-- registrada com o texto e o que aconteceu com ela (lista aplicada,
-- ignorada, sem texto, erro...). Antes, só a lista que virava importação
-- deixava rastro: o resto sumia em silêncio e não dava pra reprocessar.
create table if not exists import_mensagens_recebidas (
  id uuid primary key default gen_random_uuid(),
  fonte_id uuid references import_fontes(id) on delete set null,
  grupo_id text,
  id_externo text not null,
  autor text,
  tipo text,
  conteudo text,
  resultado text not null default 'recebida',
  detalhe text,
  execucao_id uuid references import_execucoes(id) on delete set null,
  recebida_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index if not exists import_mensagens_recebidas_recebida_em_idx on import_mensagens_recebidas (recebida_em desc);
create index if not exists import_mensagens_recebidas_id_externo_idx on import_mensagens_recebidas (id_externo);

alter table import_mensagens_recebidas enable row level security;
drop policy if exists "import_mensagens_recebidas_staff_all" on import_mensagens_recebidas;
create policy "import_mensagens_recebidas_staff_all" on import_mensagens_recebidas for all using (current_user_cargo() in ('admin', 'gerente'));
