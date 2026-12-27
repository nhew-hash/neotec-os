-- Aviso por WhatsApp quando a IA do atendimento passa um caso pra equipe.
-- numero_vendedor_perguntas (Nhew) recebe sempre; este número (Julya) recebe
-- só no horário da loja (seg a sex 9h-19h, sábado 9h-14h).
alter table configuracoes_ia add column if not exists numero_aviso_equipe_horario text;
