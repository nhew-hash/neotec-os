import { describe, expect, it } from "vitest";
import { montarExtrato, preverMes } from "@/utils/investidor-extrato";
import type { TipoMovimentoInvestidor } from "@/types";

const mov = (id: string, data: string, tipo: TipoMovimentoInvestidor, valor: number) => ({ id, data, tipo, valor, observacao: null });

describe("montarExtrato", () => {
  it("separa entradas e saídas e só mexe no capital com aporte, reinvestimento e saque", () => {
    const extrato = montarExtrato([
      mov("e", "2026-11-27T22:23:00-03:00", "aporte", 5000),
      mov("a", "2026-08-12T19:43:00-03:00", "aporte", 3000),
      mov("b", "2026-08-22T14:11:00-03:00", "retorno", 200),
      mov("c", "2026-09-16T12:41:00-03:00", "saque", 300),
      mov("d", "2026-11-27T21:40:00-03:00", "reinvestimento", 300),
    ]);

    expect(extrato.capitalAtual).toBe(8000);
    expect(extrato.totalEntradas).toBe(8300);
    expect(extrato.totalSaidas).toBe(500);
    expect(extrato.totalRetornos).toBe(200);
    expect(extrato.totalReinvestido).toBe(300);
    expect(extrato.lucroGerado).toBe(500);

    // mais recente primeiro, com o saldo do capital depois de cada movimento
    expect(extrato.linhas.map((l) => [l.id, l.saldoCapital])).toEqual([
      ["e", 8000],
      ["d", 3000],
      ["c", 2700],
      ["b", 3000],
      ["a", 3000],
    ]);
    expect(extrato.linhas.find((l) => l.id === "b")?.entrada).toBe(false);
  });

  it("soma os retornos por mês no horário de Brasília", () => {
    const extrato = montarExtrato([
      mov("a", "2026-11-04T22:49:00-03:00", "retorno", 150),
      mov("b", "2026-11-30T23:30:00-03:00", "retorno", 50),
      mov("c", "2026-12-03T15:53:00-03:00", "retorno", 98),
      mov("d", "2026-12-09T20:50:00-03:00", "retorno", 80),
      mov("e", "2026-12-16T21:23:00-03:00", "retorno", 100),
      mov("f", "2026-11-27T22:23:00-03:00", "aporte", 5000),
    ]);
    expect(extrato.retornosPorMes).toEqual([
      { mes: "2026-12", rotulo: "dez/2026", total: 278, quantidade: 3 },
      { mes: "2026-11", rotulo: "nov/2026", total: 200, quantidade: 2 },
    ]);
  });

  it("não perde centavos ao somar", () => {
    const extrato = montarExtrato([mov("a", "2026-12-01", "retorno", 0.1), mov("b", "2026-12-02", "retorno", 0.2)]);
    expect(extrato.totalRetornos).toBe(0.3);
  });
});

describe("preverMes", () => {
  it("soma o que já entrou no mês e até R$ 100 por telefone na loja", () => {
    const extrato = montarExtrato([
      mov("a", "2026-12-03T15:53:00-03:00", "retorno", 98),
      mov("b", "2026-12-16T21:23:00-03:00", "retorno", 100),
      mov("c", "2026-11-04T22:49:00-03:00", "retorno", 150),
    ]);
    expect(preverMes(extrato, 6, new Date("2026-12-22T13:00:00Z"))).toEqual({
      rotuloMes: "dez/2026", recebidoNoMes: 198, telefones: 6, potencialRestante: 600,
    });
  });
});
