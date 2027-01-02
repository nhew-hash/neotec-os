-- ============================================================================
-- NEOTEC OS — MIGRAÇÃO FASE 289 (Supabase / PostgreSQL)
-- Link aberto (sem login) do investidor: /meu-investimento/<token>.
-- O token é um UUID aleatório, impossível de adivinhar. null = link desligado.
-- A página lê os dados no servidor com a service role, filtrando pelo token,
-- e mostra só o extrato, as vendas e os telefones DESSE investidor.
-- Idempotente.
-- ============================================================================

alter table investidores add column if not exists link_token uuid;
create unique index if not exists idx_investidores_link_token on investidores(link_token) where link_token is not null;

comment on column investidores.link_token is 'Token do link aberto /meu-investimento/<token>. null = link desligado.';

notify pgrst, 'reload schema';
