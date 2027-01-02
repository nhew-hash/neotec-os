-- Fase 294: blocos de conversão da página principal da loja
-- (faixa de benefícios, "quanto fica a parcela" do boleto, como funciona,
-- comparação e dúvidas). Textos e valores vêm do código (src/config/boleto.ts).
alter type tipo_secao_home add value if not exists 'faixa_beneficios';
alter type tipo_secao_home add value if not exists 'simulador_boleto';
alter type tipo_secao_home add value if not exists 'como_funciona';
alter type tipo_secao_home add value if not exists 'comparacao';
alter type tipo_secao_home add value if not exists 'duvidas';
