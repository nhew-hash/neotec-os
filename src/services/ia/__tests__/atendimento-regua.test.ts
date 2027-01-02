import { describe, expect, it } from "vitest";
import { decidirAcaoRegua, ehMensagemAutomatica, precisaPerguntarQuemContinua, type MensagemRegua } from "../atendimento-regua";
import { agruparEstoque, formatarTabelaLocacao, valorParcelaCartao } from "../atendimento-contexto.service";
import { interpretarResposta, temLinkEstranho, LINK_FORMULARIO_BOLETO, montarSistemaAtendimento, INFORMACOES_LOJA_PADRAO } from "../ia-atendimento.service";

const aberta = { status: "aberta", ia_pausada: false, nao_contatar: false, ia_controle: null };
// Horário de Brasília = UTC-3
const brt = (dia: number, hora: number, min = 0) => new Date(Date.UTC(2026, 11, dia, hora + 3, min)).toISOString();
let seq = 0;
const msg = (direcao: "entrada" | "saida", quando: string, conteudo = "oi", extra: Partial<MensagemRegua> = {}): MensagemRegua => ({
  id: `m${++seq}`, direcao, tipo: "texto", conteudo, criado_em: quando, enviado_por_ia: false, ia_tipo: null, ...extra,
});
const saudacao = (quando: string) =>
  msg("saida", quando, "Oi! Aqui é da NEOTEC 📱 Loja física na Rua Rui Barbosa, 355, Centro, Araguari.\nJá já te respondo! Pra adiantar, me conta:");

describe("régua do atendimento", () => {
  it("cliente esperando há 7 min (só a saudação automática respondeu) → responder", () => {
    const d = decidirAcaoRegua(aberta, [msg("entrada", brt(23, 13, 30)), saudacao(brt(23, 13, 30))], new Date(brt(23, 13, 37)));
    expect(d.acao).toBe("responder");
  });

  it("responde na hora: espera só 1 min pra juntar mensagens em sequência", () => {
    expect(decidirAcaoRegua(aberta, [msg("entrada", brt(23, 13, 30))], new Date(brt(23, 13, 30, ))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, [msg("entrada", brt(23, 13, 30))], new Date(brt(23, 13, 31))).acao).toBe("responder");
  });

  it("Julya respondeu → IA não entra; cliente escreve de novo e Julya some 30 min → IA volta", () => {
    const base = [msg("entrada", brt(23, 10, 0)), msg("saida", brt(23, 10, 2), "Oii, me chamo Julya")];
    expect(decidirAcaoRegua(aberta, base, new Date(brt(23, 10, 30))).acao).toBe("nada");
    const depois = [...base, msg("entrada", brt(23, 11, 0), "e no boleto?")];
    expect(decidirAcaoRegua(aberta, depois, new Date(brt(23, 11, 7))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, depois, new Date(brt(23, 11, 31))).acao).toBe("responder");
  });

  it("responde 24h: de noite, sábado à tarde e domingo também", () => {
    expect(decidirAcaoRegua(aberta, [msg("entrada", brt(22, 23, 40))], new Date(brt(22, 23, 41))).acao).toBe("responder");
    expect(decidirAcaoRegua(aberta, [msg("entrada", brt(26, 16, 0))], new Date(brt(26, 16, 1))).acao).toBe("responder");
    expect(decidirAcaoRegua(aberta, [msg("entrada", brt(27, 3, 0))], new Date(brt(27, 3, 1))).acao).toBe("responder");
  });

  it("equipe respondeu e não disse se a IA continua: espera 30 min", () => {
    const conversa = [
      msg("entrada", brt(23, 10, 0)), msg("saida", brt(23, 10, 1), "oi! tem sim", { enviado_por_ia: true, ia_tipo: "responder" }),
      msg("saida", brt(23, 10, 5), "Oii, aqui é a Julya"), msg("entrada", brt(23, 10, 10), "e no boleto?"),
    ];
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(23, 10, 11))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(23, 10, 39))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(23, 10, 41))).acao).toBe("responder");
    // Julya respondeu "1": a IA continua na hora
    const liberada = { ...aberta, ia_controle: { ia_continua_desde: brt(23, 10, 8) } };
    expect(decidirAcaoRegua(liberada, conversa, new Date(brt(23, 10, 11))).acao).toBe("responder");
    // Julya respondeu "2": IA fora por 12h
    const equipe = { ...aberta, ia_controle: { equipe_ate: brt(23, 22, 8) } };
    expect(decidirAcaoRegua(equipe, conversa, new Date(brt(23, 12, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(equipe, conversa, new Date(brt(23, 22, 10))).acao).toBe("responder");
  });

  it("pergunta quem continua uma vez, só se a IA estava atendendo", () => {
    const ia = msg("saida", brt(23, 10, 1), "oi! tem sim", { enviado_por_ia: true });
    const conversa = [msg("entrada", brt(23, 10, 0)), ia, msg("saida", brt(23, 10, 5), "Oii, aqui é a Julya")];
    expect(precisaPerguntarQuemContinua(aberta, conversa, new Date(brt(23, 10, 6)))).toBe(ia.id);
    expect(precisaPerguntarQuemContinua({ ...aberta, ia_controle: { pergunta_equipe_apos: ia.id } }, conversa, new Date(brt(23, 10, 7)))).toBeNull();
    // Julya atendeu desde o começo: nada a perguntar
    expect(precisaPerguntarQuemContinua(aberta, [msg("entrada", brt(23, 10, 0)), msg("saida", brt(23, 10, 1), "Oi, Julya aqui")], new Date(brt(23, 10, 2)))).toBeNull();
    // a saudação automática não conta como equipe
    expect(precisaPerguntarQuemContinua(aberta, [msg("entrada", brt(23, 10, 0)), ia, saudacao(brt(23, 10, 2))], new Date(brt(23, 10, 3)))).toBeNull();
  });

  it("follow-up e encerrar só de dia, de segunda a sexta (sem fim de semana e feriado)", () => {
    const conversa = [msg("entrada", brt(22, 18, 0), "quanto o 13?"), msg("saida", brt(22, 18, 3), "a partir de R$1.649")];
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(22, 21, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(23, 9, 1))).acao).toBe("followup");
    const sabado = [msg("entrada", brt(26, 11, 0), "tem o 15?"), msg("saida", brt(26, 11, 7), "tem sim")];
    expect(decidirAcaoRegua(aberta, sabado, new Date(brt(26, 13, 30))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, sabado, new Date(brt(26, 13, 30)))).toMatchObject({ motivo: "sem follow-up no fim de semana e feriado" });
    expect(decidirAcaoRegua(aberta, sabado, new Date(brt(26, 15, 0))).acao).toBe("nada");
  });

  it("só áudio ou foto também é respondido; documento e mídia de mais de 1 dia ficam pra equipe", () => {
    const so = (tipo: string) => [msg("entrada", brt(23, 10, 0), `[${tipo}]`, { tipo })];
    expect(decidirAcaoRegua(aberta, so("audio"), new Date(brt(23, 10, 1))).acao).toBe("responder");
    expect(decidirAcaoRegua(aberta, so("imagem"), new Date(brt(23, 10, 1))).acao).toBe("responder");
    expect(decidirAcaoRegua(aberta, so("documento"), new Date(brt(23, 10, 30))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, so("audio"), new Date(brt(24, 10, 30))).acao).toBe("nada");
  });

  it("três toques: 2h depois, manhã seguinte e uns 3 dias depois, e para", () => {
    // 04/01/2027 é segunda
    const d = (dia: number, h: number, m = 0) => new Date(Date.UTC(2027, 0, dia, h + 3, m)).toISOString();
    const conversa = [msg("entrada", d(4, 10, 0), "quanto o 13?"), msg("saida", d(4, 10, 3), "a partir de R$1.649")];
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(4, 11, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(4, 12, 5))).acao).toBe("followup");

    const toque1 = [...conversa, msg("saida", d(4, 12, 5), "Ficou alguma dúvida do 13?", { enviado_por_ia: true, ia_tipo: "followup" })];
    expect(decidirAcaoRegua(aberta, toque1, new Date(d(4, 18, 0))).acao).toBe("nada");
    const segundo = decidirAcaoRegua(aberta, toque1, new Date(d(5, 9, 1)));
    expect(segundo).toMatchObject({ acao: "followup", chave: `${conversa[0].id}:followup2` });

    const toque2 = [...toque1, msg("saida", d(5, 9, 1), "Tenho o 13 a partir de R$1.649", { enviado_por_ia: true, ia_tipo: "followup" })];
    expect(decidirAcaoRegua(aberta, toque2, new Date(d(6, 10, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, toque2, new Date(d(7, 9, 1))).acao).toBe("encerrar");

    const fim = [...toque2, msg("saida", d(7, 9, 1), "Separei uma opção pra você", { enviado_por_ia: true, ia_tipo: "encerrar" })];
    expect(decidirAcaoRegua(aberta, fim, new Date(d(8, 15, 0))).acao).toBe("nada");
  });

  it("toque que cai no fim de semana espera a segunda", () => {
    const d = (dia: number, h: number, m = 0) => new Date(Date.UTC(2027, 0, dia, h + 3, m)).toISOString();
    // sexta 08/01
    const conversa = [msg("entrada", d(8, 10, 0), "tem o 15?"), msg("saida", d(8, 10, 3), "tem sim"), msg("saida", d(8, 12, 30), "Ficou dúvida do 15?", { enviado_por_ia: true, ia_tipo: "followup" })];
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(9, 10, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(10, 10, 0))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(11, 9, 1))).acao).toBe("followup");
  });

  it("follow-up que a Julya fez na mão conta como 1º toque: a IA manda o 2º na manhã seguinte", () => {
    const d = (dia: number, h: number, m = 0) => new Date(Date.UTC(2027, 0, dia, h + 3, m)).toISOString();
    const conversa = [
      msg("entrada", d(4, 12, 2), "iPhone 13"),
      msg("saida", d(4, 13, 45), "a partir de R$1.649"),
      msg("saida", d(4, 18, 39), "Conseguiu ver o valor do 13?"),
    ];
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(4, 18, 50))).acao).toBe("nada");
    expect(decidirAcaoRegua(aberta, conversa, new Date(d(5, 9, 1))).acao).toBe("followup");
  });

  it("nada depois de 7 dias da última mensagem do cliente", () => {
    const conversa = [msg("entrada", brt(15, 10, 0)), msg("saida", brt(15, 10, 3))];
    expect(decidirAcaoRegua(aberta, conversa, new Date(brt(23, 10, 0))).acao).toBe("nada");
  });

  it("IA pausada, não contatar e etapa pulada são respeitados", () => {
    const conversa = [msg("entrada", brt(23, 10, 0))];
    const agora = new Date(brt(23, 10, 30));
    expect(decidirAcaoRegua({ ...aberta, ia_pausada: true }, conversa, agora).acao).toBe("nada");
    expect(decidirAcaoRegua({ ...aberta, nao_contatar: true }, conversa, agora).acao).toBe("nada");
    expect(decidirAcaoRegua({ ...aberta, ia_controle: { pulados: [`${conversa[0].id}:responder`] } }, conversa, agora).acao).toBe("nada");
  });

  it("reconhece a saudação automática", () => {
    expect(ehMensagemAutomatica(saudacao(brt(23, 10)))).toBe(true);
    expect(ehMensagemAutomatica(msg("saida", brt(23, 10), "Oii, me chamo Julya e vou fazer o seu atendimento!"))).toBe(false);
  });
});

describe("estoque e cartão", () => {
  it("ignora preço cadastrado errado (bem abaixo do resto do grupo)", () => {
    const item = (preco: number) => ({ categoria: "iphone", modelo: "iPhone 17", condicao: "seminovo", memoria: "256GB", preco, cor: "Preto", bateria: 95 });
    const [linha] = agruparEstoque([item(2377), item(4999), item(5100), item(5200)]);
    expect(linha.aPartirDe).toBe(4999);
    expect(linha.quantidade).toBe(3);
  });

  it("parcela do cartão bate com a conta da equipe (iPad R$3.500)", () => {
    const taxas = new Map([[10, 9.53], [12, 10.77], [18, 14.92]]);
    expect(valorParcelaCartao(3500, 10, taxas)).toBe(386.87);
    expect(valorParcelaCartao(3500, 12, taxas)).toBe(326.87);
    expect(valorParcelaCartao(3500, 18, taxas)).toBe(228.54);
  });
});

describe("resposta da IA", () => {
  it("nunca envia mensagem com {nome} sem preencher", () => {
    const r = interpretarResposta(JSON.stringify({ decisao: "enviar", mensagem: "Oi {nome} 😊 conseguiu ver?" }));
    expect(r.decisao).toBe("nao_enviar");
    expect(r.chamarEquipe).toBe(true);
  });

  it("JSON quebrado não vira mensagem pro cliente", () => {
    expect(interpretarResposta("Olá! tudo bem").decisao).toBe("nao_enviar");
  });
  it("link: só o formulário e o site da Neotec passam", () => {
    expect(temLinkEstranho(`Preenche aqui: ${LINK_FORMULARIO_BOLETO}`)).toBe(false);
    expect(temLinkEstranho("Nosso site é neotecbrasil.com")).toBe(false);
    expect(temLinkEstranho("Paga aqui: https://pix-neotec.com/x")).toBe(true);
    expect(temLinkEstranho("bit.ly/abc")).toBe(true);
    expect(temLinkEstranho("Fica a partir de R$1.649 à vista. Vem ver amanhã?")).toBe(false);
    const r = interpretarResposta(JSON.stringify({ decisao: "enviar", mensagem: "Acessa https://golpe.com" }));
    expect(r.decisao).toBe("nao_enviar");
    expect(r.chamarEquipe).toBe(true);
    const ok = interpretarResposta(JSON.stringify({ decisao: "enviar", mensagem: `Preenche: ${LINK_FORMULARIO_BOLETO}` }));
    expect(ok.decisao).toBe("enviar");
  });

  it("instruções: só plano mensal (locação), sem boleto nem análise de crédito", () => {
    const sistema = montarSistemaAtendimento(INFORMACOES_LOJA_PADRAO);
    // regra do dono (02/01/2027): a Neotec parou o boleto com análise; só locação
    expect(sistema).not.toContain(LINK_FORMULARIO_BOLETO);
    expect(sistema).toMatch(/NÃO faz mais boleto com análise de crédito/);
    expect(sistema).toMatch(/pagando por mês, e no final ele pode ser seu/);
    expect(sistema).toMatch(/não pode formatar o aparelho nem trocar de celular/);
    expect(sistema).not.toMatch(/ANÁLISE À DISTÂNCIA/);
    expect(sistema).toMatch(/QUANDO A EQUIPE ESTÁ NA CONVERSA/);
    expect(sistema).toMatch(/FUNIL DO ATENDIMENTO/);
    // regra do dono (02/01/2027): plano mensal só com seminovo
    expect(sistema).toMatch(/plano mensal é só pra iPhone SEMINOVO/);
    expect(sistema).toMatch(/Nunca ofereça iPhone lacrado no plano mensal/);
    expect(sistema).toMatch(/Não olhe o estoque pra calcular nem pra conferir o plano/);
    expect(sistema).toMatch(/chame sempre de caução/);
    // regra do dono (02/01/2027): sem modelo, "caução a partir de R$ 600"; com modelo, o caução e a parcela dele
    expect(sistema).toMatch(/caução é a partir de R\$ 600/);
    expect(sistema).toMatch(/seminovos, testados e revisados/);
    expect(sistema).toMatch(/diga o caução e a parcela DAQUELE modelo na tabela/);
    expect(sistema).toMatch(/caução que o cliente disse que tem não alcança o modelo/);
    // a espera é decidida pela régua; o texto pra IA não pode falar em "6 minutos" (ela deixou de responder por isso em 27/12)
    expect(sistema).not.toMatch(/6 minutos/);
    // regra do dono (28/12): Android não entra na troca
    expect(sistema).toMatch(/SÓ iPhone na troca/);
    expect(sistema).toMatch(/Android .*não pega/);
    expect(sistema).toMatch(/COMPRA iPhone usado/);
    expect(sistema).toMatch(/Notebook a loja não compra/);
  });

  it("tabela da locação sai com os valores reais e some quando está vazia", () => {
    expect(formatarTabelaLocacao([])).toBe("");
    const t = formatarTabelaLocacao([{ modelo: "iPhone 13", entrada: "900.00", parcelas: 12, valor_parcela: "350.00" }]);
    expect(t).toMatch(/TABELA DA LOCAÇÃO/);
    expect(t).toMatch(/SÓ iPhone SEMINOVO, nunca lacrado/);
    expect(t).toMatch(/iPhone 13: caução de R\$\s?900,00 \+ 12x de R\$\s?350,00/);
  });
});
