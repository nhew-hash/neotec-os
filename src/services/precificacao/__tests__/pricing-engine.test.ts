import { describe, expect, it } from "vitest";
import { PricingEngine, type TaxaParcela } from "../pricing-engine";

// Tabela real da loja (dez/2026): 12x = 10,77% (R$ 1.000 vira R$ 1.120,70), 18x = 14,92%.
const taxas: TaxaParcela[] = [
  { parcela: 0, taxaPercentual: 0 },
  { parcela: 1, taxaPercentual: 2.99 },
  { parcela: 12, taxaPercentual: 10.77 },
  { parcela: 18, taxaPercentual: 14.92 },
];

describe("PricingEngine — sem juros até Nx", () => {
  it("embute só a taxa da maior parcela sem juros, não a de 18x", () => {
    const r = new PricingEngine(taxas, { modoJuros: "embutir_juros", descontoPixPercentual: 10, parcelasSemJurosAte: 12 }).calcular(2149);
    expect(r.precoVitrine).toBeCloseTo(2149 / (1 - 0.1077), 2);
    expect(r.precoPix).toBeCloseTo(r.precoVitrine * 0.9, 2);
    const p12 = r.parcelas.find((p) => p.numero === 12)!;
    expect(p12.temJuros).toBe(false);
    expect(p12.valorTotal).toBeCloseTo(r.precoVitrine, 2);
  });

  it("acima do limite cobra juros e a loja recebe o mesmo líquido", () => {
    const r = new PricingEngine(taxas, { modoJuros: "embutir_juros", descontoPixPercentual: 10, parcelasSemJurosAte: 12 }).calcular(2149);
    const p18 = r.parcelas.find((p) => p.numero === 18)!;
    expect(p18.temJuros).toBe(true);
    expect(p18.valorTotal).toBeCloseTo(2149 / (1 - 0.1492), 2);
    expect(p18.valorTotal * (1 - 0.1492)).toBeCloseTo(2149, 2);
  });

  it("sem limite configurado mantém o comportamento antigo (todas sem juros)", () => {
    const r = new PricingEngine(taxas, { modoJuros: "embutir_juros", descontoPixPercentual: 10 }).calcular(1000);
    expect(r.precoVitrine).toBeCloseTo(1000 / (1 - 0.1492), 2);
    expect(r.parcelas.every((p) => !p.temJuros)).toBe(true);
  });
});
