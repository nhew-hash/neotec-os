import { describe, expect, it } from "vitest";
import { destinatariosAviso, lojaAberta, montarTextoAviso } from "../atendimento-aviso-equipe";

const brt = (dia: number, hora: number, min = 0) => new Date(Date.UTC(2026, 11, dia, hora + 3, min));
const numeros = { dono: "34933001898", equipeHorario: "(34) 98891-5600" };

describe("aviso pra equipe quando a IA passa o caso", () => {
  it("horário da Julya: seg a sex 9h-19h, sábado até 14h, domingo fechado", () => {
    expect(lojaAberta(brt(28, 10))).toBe(true); // segunda
    expect(lojaAberta(brt(28, 19, 5))).toBe(false);
    expect(lojaAberta(brt(26, 13, 59))).toBe(true); // sábado
    expect(lojaAberta(brt(26, 14, 0))).toBe(false);
    expect(lojaAberta(brt(27, 11))).toBe(false); // domingo
  });

  it("no horário vai pra Julya e pro Nhew; fora, só pro Nhew", () => {
    expect(destinatariosAviso(brt(28, 10), numeros)).toEqual(["34988915600", "34933001898"]);
    expect(destinatariosAviso(brt(28, 22), numeros)).toEqual(["34933001898"]);
    expect(destinatariosAviso(brt(27, 11), numeros)).toEqual(["34933001898"]);
  });

  it("sem número da Julya cadastrado, avisa só o Nhew; sem nenhum, ninguém", () => {
    expect(destinatariosAviso(brt(28, 10), { dono: "34933001898", equipeHorario: null })).toEqual(["34933001898"]);
    expect(destinatariosAviso(brt(28, 10), { dono: "", equipeHorario: "" })).toEqual([]);
  });

  it("texto do aviso: cliente, motivo, o que a IA disse e o link da conversa", () => {
    const t = montarTextoAviso({ nomeCliente: "Bia", telefoneCliente: "5534999998888", motivo: "Quer valor de troca do 11", mensagemDaIA: "Vou ver com a equipe e já te retorno.", conversaId: "abc" });
    expect(t).toContain("Bia — (34) 99999-8888");
    expect(t).toContain("Motivo: Quer valor de troca do 11");
    expect(t).toContain('A IA já respondeu: "Vou ver com a equipe e já te retorno."');
    expect(t).toContain("https://neotecbrasil.com/comunicacao/abc");
    const semResposta = montarTextoAviso({ nomeCliente: null, telefoneCliente: "5534999998888", motivo: null, mensagemDaIA: null, conversaId: "x" });
    expect(semResposta).toContain("ficou pra vocês");
  });
});
