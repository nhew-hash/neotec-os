-- Ponto pelo celular e checklist diário da equipe (pedido do dono, 02/01/2027).
-- A funcionária bate o ponto na aba Ponto (chegada, saída pro almoço, volta,
-- saída) e recebe no WhatsApp a hora e o atraso. De segunda a sábado (nos
-- dias dela) às 10h30 o sistema manda o checklist; ela responde e a IA marca
-- o que foi feito. O dono só recebe aviso quando precisa dele.
-- Idempotente.

-- Jornada de cada pessoa da equipe. Os envios só saem com as chaves ligadas.
create table if not exists public.equipe_jornada (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  loja_id uuid,
  -- WhatsApp pessoal da pessoa (só dígitos, com DDD).
  telefone_whatsapp text,
  -- {"1": {"entrada": "09:00", "saida_almoco": "12:00", "volta_almoco": "13:00", "saida": "18:00"}, "3": null, ...}
  escala jsonb not null,
  tolerancia_min integer not null default 5,
  avisos_ponto_whatsapp boolean not null default false,
  checklist_ativo boolean not null default false,
  -- Avisa o dono quando não há ponto de chegada 30 min depois do horário.
  avisar_dono_sem_chegada boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.ponto_registros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  loja_id uuid,
  -- Dia no horário de Brasília.
  data date not null,
  tipo text not null check (tipo in ('entrada', 'saida_almoco', 'volta_almoco', 'saida')),
  registrado_em timestamptz not null default now(),
  -- Horário previsto (HH:MM) daquele tipo no dia; null = dia de folga.
  previsto text,
  situacao text check (situacao in ('no_horario', 'atraso', 'saiu_antes', 'folga')),
  minutos integer not null default 0,
  aviso_whatsapp text check (aviso_whatsapp in ('enviado', 'erro', 'desligado')),
  unique (usuario_id, data, tipo)
);

create index if not exists ponto_registros_usuario_data_idx on public.ponto_registros (usuario_id, data desc);

create table if not exists public.checklist_diario (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  loja_id uuid,
  data date not null,
  itens jsonb not null,
  -- {"limpeza": true, "video_amanha": false}
  estado jsonb not null default '{}'::jsonb,
  enviado_em timestamptz,
  respondido_em timestamptz,
  ultima_resposta text,
  unique (usuario_id, data)
);

-- Um aviso de cada tipo por pessoa por dia (não repete).
create table if not exists public.equipe_avisos_dono (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('sem_chegada', 'checklist_sem_resposta', 'checklist_pendente')),
  texto text,
  enviado_em timestamptz not null default now(),
  primary key (usuario_id, data, tipo)
);

alter table public.equipe_jornada enable row level security;
alter table public.ponto_registros enable row level security;
alter table public.checklist_diario enable row level security;
alter table public.equipe_avisos_dono enable row level security;

-- Cada um vê o próprio; admin vê todos da loja. Gravação só pelo servidor
-- (service role), com a hora do servidor — ninguém escolhe a hora do ponto.
drop policy if exists equipe_jornada_ver on public.equipe_jornada;
create policy equipe_jornada_ver on public.equipe_jornada
  for select to authenticated
  using (usuario_id = auth.uid() or (current_user_cargo() = 'admin' and loja_id = current_user_loja_id()));

drop policy if exists ponto_registros_ver on public.ponto_registros;
create policy ponto_registros_ver on public.ponto_registros
  for select to authenticated
  using (usuario_id = auth.uid() or (current_user_cargo() = 'admin' and loja_id = current_user_loja_id()));

drop policy if exists checklist_diario_ver on public.checklist_diario;
create policy checklist_diario_ver on public.checklist_diario
  for select to authenticated
  using (usuario_id = auth.uid() or (current_user_cargo() = 'admin' and loja_id = current_user_loja_id()));

revoke all on public.equipe_jornada, public.ponto_registros, public.checklist_diario, public.equipe_avisos_dono from anon, public;
grant select on public.equipe_jornada, public.ponto_registros, public.checklist_diario to authenticated;
grant all on public.equipe_jornada, public.ponto_registros, public.checklist_diario, public.equipe_avisos_dono to service_role;

-- Julya: horário combinado em 02/01/2027 (quarta folga, sábado até 13h).
-- Número (34) 98891-5600, o que o dono aprovou em 26/12 pros avisos da IA.
-- Chaves desligadas: só ligam com o ok do dono.
insert into public.equipe_jornada (usuario_id, loja_id, telefone_whatsapp, escala)
select u.id, u.loja_id, '34988915600',
  '{"0": null,
    "1": {"entrada": "09:00", "saida_almoco": "12:00", "volta_almoco": "13:00", "saida": "18:00"},
    "2": {"entrada": "09:00", "saida_almoco": "12:00", "volta_almoco": "13:00", "saida": "18:00"},
    "3": null,
    "4": {"entrada": "09:00", "saida_almoco": "12:00", "volta_almoco": "13:00", "saida": "18:00"},
    "5": {"entrada": "09:00", "saida_almoco": "12:00", "volta_almoco": "13:00", "saida": "18:00"},
    "6": {"entrada": "09:00", "saida_almoco": null, "volta_almoco": null, "saida": "13:00"}}'::jsonb
from public.usuarios u
where u.id = 'cb1126c1-f80d-45e9-adbd-e1a3ff50b796'
on conflict (usuario_id) do nothing;

-- Agendador: a cada 5 min chama a rotina da equipe (checklist e avisos).
-- Mesmo segredo do agendador da IA (fase290). Sem chave ligada, não faz nada.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'rotina-equipe') then
    perform cron.unschedule('rotina-equipe');
  end if;
  perform cron.schedule(
    'rotina-equipe',
    '*/5 * * * *',
    $job$
      select net.http_post(
        url := 'https://neotecbrasil.com/api/cron/rotina-equipe',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-agendador-segredo', (select agendador_segredo from public.configuracoes_ia limit 1)
        ),
        body := '{}'::jsonb
      );
    $job$
  );
end $$;
