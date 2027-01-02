-- Regra do dono (02/01/2027): quando a Julya entra numa conversa que a IA
-- atendia, ela e o Nhew recebem um resumo de uma linha, só no horário da
-- loja. Número pessoal da Julya pra esse resumo (os avisos de "a IA precisa
-- de você" continuam indo só pro Nhew).
alter table public.configuracoes_ia add column if not exists numero_resumo_equipe text;
