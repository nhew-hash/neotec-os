-- ============================================================================
-- NEOTEC OS — MIGRAÇÃO FASE 290 (Supabase / PostgreSQL)
-- IA de atendimento do WhatsApp: régua do dono (23/12).
--  * A IA só entra depois de 6 min sem resposta da equipe, até as 20h,
--    1 follow-up em 2h, pergunta de encerrar em 1 dia, máximo 3 dias.
--  * Resposta da equipe não pausa mais a IA pra sempre (ela volta se a
--    equipe parar de responder). "Pausar IA" no chat continua valendo.
--  * Modo teste: a IA gera a resposta e grava em whatsapp_ia_simulacoes,
--    sem mandar nada pro cliente. Começa LIGADO.
--  * pg_cron chama /api/cron/ia-atendimento a cada minuto, das 9h às 20h.
-- Idempotente.
-- ============================================================================

alter table whatsapp_mensagens add column if not exists ia_tipo text;
comment on column whatsapp_mensagens.ia_tipo is 'Etapa da régua da IA: responder, followup ou encerrar (null = não foi a régua).';

alter table whatsapp_conversas add column if not exists ia_controle jsonb;
alter table whatsapp_conversas add column if not exists ia_processando_ate timestamptz;
comment on column whatsapp_conversas.ia_controle is 'Etapas da régua que a IA avaliou e pulou (ex: cliente disse que volta depois).';
comment on column whatsapp_conversas.ia_processando_ate is 'Trava curta enquanto a IA gera a resposta, pra duas rodadas não responderem juntas.';

alter table configuracoes_ia add column if not exists atendimento_modo_teste boolean not null default true;
alter table configuracoes_ia add column if not exists agendador_segredo text;
update configuracoes_ia set agendador_segredo = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') where agendador_segredo is null;
comment on column configuracoes_ia.atendimento_modo_teste is 'true = a IA só simula (grava em whatsapp_ia_simulacoes), não envia pro cliente.';

create table if not exists whatsapp_ia_simulacoes (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references whatsapp_conversas(id) on delete cascade,
  tipo text not null,
  decisao text not null,
  mensagem text,
  motivo text,
  chamar_equipe boolean not null default false,
  enviada boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists idx_whatsapp_ia_simulacoes_criado on whatsapp_ia_simulacoes(criado_em desc);
alter table whatsapp_ia_simulacoes enable row level security;
drop policy if exists "equipe le simulacoes da ia" on whatsapp_ia_simulacoes;
create policy "equipe le simulacoes da ia" on whatsapp_ia_simulacoes for select to authenticated using (true);

-- Conversas abertas que ficaram pausadas só porque alguém da equipe
-- respondeu: voltam pra régua (quem pediu pra não ser contatado continua fora).
update whatsapp_conversas
   set ia_pausada = false
 where status = 'aberta'
   and ia_pausada = true
   and coalesce(nao_contatar, false) = false;

-- Agendador: a cada minuto das 9h às 20h59 de Brasília (12h-23h59 UTC).
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'ia-atendimento-whatsapp') then
    perform cron.unschedule('ia-atendimento-whatsapp');
  end if;
  perform cron.schedule(
    'ia-atendimento-whatsapp',
    '* 12-23 * * *',
    $job$
      select net.http_post(
        url := 'https://neotecbrasil.com/api/cron/ia-atendimento',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-agendador-segredo', (select agendador_segredo from public.configuracoes_ia limit 1)
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 55000
      );
    $job$
  );
end $$;

notify pgrst, 'reload schema';
