import { describe, expect, it } from "vitest";
import { MODELOS_BOLETO_TABELA, PARCELA_MINIMA_BOLETO, modeloBoletoPorNome } from "../boleto";

describe("tabela do boleto", () => {
  it("nenhuma parcela abaixo do piso de R$ 300", () => {
    expect(MODELOS_BOLETO_TABELA.every((x) => x.aPartirDe >= PARCELA_MINIMA_BOLETO)).toBe(true);
    expect(MODELOS_BOLETO_TABELA.find((x) => x.valor === "iphone_13")?.aPartirDe).toBe(300);
  });

  it("reconhece o modelo pelo nome do produto", () => {
    expect(modeloBoletoPorNome("iPhone 15 Pro Max 256GB Seminovo")?.valor).toBe("iphone_15_pro_max");
    expect(modeloBoletoPorNome("iPhone 16 Pro")?.valor).toBe("iphone_16_pro");
    expect(modeloBoletoPorNome("iPhone 13")?.valor).toBe("iphone_13");
    expect(modeloBoletoPorNome("iPhone 14 Plus")).toBeNull();
    expect(modeloBoletoPorNome("iPhone 11")).toBeNull();
    expect(modeloBoletoPorNome("Galaxy S24")).toBeNull();
  });
});
