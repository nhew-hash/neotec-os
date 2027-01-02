import { describe, expect, it } from "vitest";
import { diaDaLoja, diaDeFollowup, lojaAbertaAgora, pascoa, textoHorarioParaIA } from "../feriados";

// Horário de Brasília = UTC-3: 12h em Brasília = 15h UTC.
const br = (iso: string) => new Date(`${iso}-03:00`);

describe("feriados e horário da loja", () => {
  it("calcula a Páscoa", () => {
    expect(pascoa(2027).toISOString().slice(0, 10)).toBe("2027-03-28");
    expect(pascoa(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
  });
  it("01/01 é feriado e a loja não conta como aberta", () => {
    const d = br("2027-01-01T18:44:00");
    expect(diaDaLoja(d).tipo).toBe("feriado");
    expect(lojaAbertaAgora(d)).toBe(false);
    expect(textoHorarioParaIA(d)).toContain("FERIADO (Ano Novo");
  });
  it("feriados de Araguari e móveis", () => {
    expect(diaDaLoja(br("2027-08-28T10:00:00")).nome).toBe("Dia da Cidade de Araguari");
    expect(diaDaLoja(br("2027-08-06T10:00:00")).tipo).toBe("feriado");
    expect(diaDaLoja(br("2027-03-26T10:00:00")).nome).toBe("Sexta-feira da Paixão");
    expect(diaDaLoja(br("2027-05-27T10:00:00")).nome).toBe("Corpus Christi");
    expect(diaDaLoja(br("2027-02-09T10:00:00")).tipo).toBe("a_confirmar");
  });
  it("dia normal: aberta no horário, sábado até 14h, domingo fechada", () => {
    expect(lojaAbertaAgora(br("2027-01-04T10:00:00"))).toBe(true);
    expect(lojaAbertaAgora(br("2027-01-04T19:30:00"))).toBe(false);
    expect(lojaAbertaAgora(br("2027-01-02T13:00:00"))).toBe(true);
    expect(lojaAbertaAgora(br("2027-01-02T14:30:00"))).toBe(false);
    expect(lojaAbertaAgora(br("2027-01-03T10:00:00"))).toBe(false);
  });
  it("virada do dia usa o horário de Brasília", () => {
    expect(diaDaLoja(br("2026-12-31T23:30:00")).tipo).toBe("a_confirmar");
    expect(diaDaLoja(br("2027-01-01T00:10:00")).tipo).toBe("feriado");
  });
  it("follow-up só de segunda a sexta em dia normal", () => {
    expect(diaDeFollowup(br("2027-01-04T10:00:00"))).toBe(true);
    expect(diaDeFollowup(br("2027-01-02T10:00:00"))).toBe(false);
    expect(diaDeFollowup(br("2027-01-03T10:00:00"))).toBe(false);
    expect(diaDeFollowup(br("2027-01-01T10:00:00"))).toBe(false);
  });
  it("texto pra IA mostra amanhã e depois", () => {
    const t = textoHorarioParaIA(br("2027-01-01T20:29:00"));
    expect(t).toContain("Amanhã (sábado, 02/01): aberta das 9h às 14h.");
    expect(t).toContain("Depois de amanhã (domingo, 03/01): fechada (domingo).");
  });
});

import { destinatariosResumo, montarResumoEquipe } from "../atendimento-aviso-equipe";

describe("resumo pra equipe quando a Julya entra", () => {
  const numeros = { dono: "34933001898", equipeHorario: null, resumoEquipe: "34988915600" };
  it("vai pra Julya e pro Nhew só no horário da loja", () => {
    expect(destinatariosResumo(br("2027-01-04T10:00:00"), numeros)).toEqual(["34988915600", "34933001898"]);
    expect(destinatariosResumo(br("2027-01-04T20:00:00"), numeros)).toEqual([]);
    expect(destinatariosResumo(br("2027-01-01T10:00:00"), numeros)).toEqual([]);
    expect(destinatariosResumo(br("2027-01-03T10:00:00"), numeros)).toEqual([]);
  });
  it("uma linha com nome, final e o que o cliente quer", () => {
    const t = montarResumoEquipe({ nomeCliente: "Bia", telefoneCliente: "5534999991234", resumo: "quer iPhone 13 no plano mensal, falta marcar visita", conversaId: "abc" });
    expect(t.split("\n\n")[0]).toBe("📋 Bia (final 1234): quer iPhone 13 no plano mensal, falta marcar visita");
    expect(t).toContain("A Aline fica quieta 30 min");
    expect(t).not.toMatch(/\*1 1234\*/);
  });
});

import { interpretarResposta } from "../ia-atendimento.service";
import { montarAvisoFalhaIA, PREFIXO_FALHA_IA } from "../atendimento-aviso-equipe";

describe("cliente pediu pra parar e aviso de falha", () => {
  it("lê cliente_pediu_parar só quando vem true", () => {
    expect(interpretarResposta(JSON.stringify({ decisao: "enviar", mensagem: "Tudo bem, não te mando mais mensagem.", cliente_pediu_parar: true })).clientePediuParar).toBe(true);
    expect(interpretarResposta(JSON.stringify({ decisao: "enviar", mensagem: "Oi" })).clientePediuParar).toBe(false);
    expect(interpretarResposta("não é json").clientePediuParar).toBe(false);
  });
  it("aviso de falha diz quando é crédito da OpenAI", () => {
    const t = montarAvisoFalhaIA(new Error("You have no credits remaining (insufficient_quota)"));
    expect(t.startsWith(PREFIXO_FALHA_IA)).toBe(true);
    expect(t).toContain("acabou o crédito da OpenAI");
    expect(montarAvisoFalhaIA(new Error("timeout"))).toContain("O erro foi na chamada da IA");
  });
});
