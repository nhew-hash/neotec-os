-- O que o cliente disse no áudio / o que aparece na foto, em texto, pra IA do
-- atendimento entender. Fica gravado pra não pagar a transcrição duas vezes.
alter table whatsapp_mensagens add column if not exists transcricao_midia text;
