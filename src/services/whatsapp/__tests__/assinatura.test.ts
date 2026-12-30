import { describe, expect, it } from "vitest";
import { assinarMensagem, nomeAssinaturaUsuario, NOME_ASSINATURA_IA } from "../assinatura";

describe("assinatura do WhatsApp", () => {
  it("põe o nome em negrito na primeira linha", () => {
    expect(assinarMensagem(NOME_ASSINATURA_IA, "Oi, tudo bem?")).toBe("*Aline:*\nOi, tudo bem?");
  });
  it("não duplica quando a IA já assinou", () => {
    expect(assinarMensagem("Aline", "*Aline:*\nOi")).toBe("*Aline:*\nOi");
    expect(assinarMensagem("Aline", "*Julya:*\n\nOi")).toBe("*Aline:*\nOi");
  });
  it("sem nome, manda sem assinatura", () => {
    expect(assinarMensagem(null, "Oi")).toBe("Oi");
  });
  it("não mexe em negrito que não é assinatura", () => {
    expect(assinarMensagem("Nhew", "*Promoção:* iPhone 13")).toBe("*Nhew:*\n*Promoção:* iPhone 13");
  });
  it("nome de quem está logado", () => {
    expect(nomeAssinaturaUsuario({ nome: "julya vieira sarmento peres" })).toBe("Julya");
    expect(nomeAssinaturaUsuario({ nome: "Administrador", cargo: "admin" })).toBe("Nhew");
    expect(nomeAssinaturaUsuario({ nome: "Jennifer Soares" })).toBe("Jennifer");
    expect(nomeAssinaturaUsuario({ nome: "funcionaria@gmail.com" })).toBeNull();
    expect(nomeAssinaturaUsuario(null)).toBeNull();
  });
});
