import { describe, expect, it } from "vitest";
import { boletoAtendeRequisito, formatarTelefoneBR, leadQualificado, mensagemWhatsapp, normalizarTelefoneBR } from "../funis";
import { leadFunilSchema } from "../funis.schema";

const EVENT_ID = "6f1b7a2e-4c1d-4d8a-9b0e-2f3c4d5e6f70";

describe("regra dos R$ 400 (iPhone no boleto)", () => {
  it("sem iPhone usado e sem modelo da tabela: precisa de caução mínimo de R$ 400", () => {
    expect(boletoAtendeRequisito({ entrada: "ate_599", temUsado: false })).toBe(false);
    expect(boletoAtendeRequisito({ entrada: "600_999", temUsado: false })).toBe(true);
    expect(boletoAtendeRequisito({ entrada: "3000_mais", temUsado: false })).toBe(true);
  });
  it("com iPhone usado: entra mesmo com menos de R$ 400, mas precisa do modelo", () => {
    expect(boletoAtendeRequisito({ entrada: "ate_599", temUsado: true, modeloUsado: "iPhone 12 Pro Max 128 GB" })).toBe(true);
    expect(boletoAtendeRequisito({ entrada: "ate_599", temUsado: true, modeloUsado: "  " })).toBe(false);
    expect(boletoAtendeRequisito({ entrada: "ate_599", temUsado: true })).toBe(false);
  });
});

describe("telefone brasileiro", () => {
  it("aceita celular e fixo, com ou sem 55, e devolve sem o 55", () => {
    expect(normalizarTelefoneBR("(34) 99999-1234")).toBe("34999991234");
    expect(normalizarTelefoneBR("+55 34 99999-1234")).toBe("34999991234");
    expect(normalizarTelefoneBR("34 3242-1234")).toBe("3432421234");
    expect(normalizarTelefoneBR("034999991234")).toBe("34999991234");
  });
  it("recusa número inválido", () => {
    expect(normalizarTelefoneBR("99999-1234")).toBeNull();
    expect(normalizarTelefoneBR("(34) 89999-1234")).toBeNull();
    expect(normalizarTelefoneBR("(01) 99999-1234")).toBeNull();
    expect(normalizarTelefoneBR("123")).toBeNull();
  });
  it("máscara", () => {
    expect(formatarTelefoneBR("34999991234")).toBe("(34) 99999-1234");
    expect(formatarTelefoneBR("3432421234")).toBe("(34) 3242-1234");
  });
});

describe("mensagens do WhatsApp", () => {
  it("boleto leva todas as respostas", () => {
    const m = mensagemWhatsapp({ funil: "iphone_boleto", respostas: { entrada: "1000_1499", temUsado: true, modeloUsado: "iPhone 12 Pro Max 128 GB", mensal: "300_400", modeloDesejado: "iphone_15" } }, "Ana");
    expect(m).toContain("Vim pelo anúncio de iPhone no boleto");
    expect(m).toContain("Nome: Ana");
    expect(m).toContain("Caução: R$ 1.000 a R$ 1.499");
    expect(m).toContain("Possui iPhone usado: Sim");
    expect(m).toContain("Modelo do usado: iPhone 12 Pro Max 128 GB");
    expect(m).toContain("Valor mensal disponível: R$ 300 a R$ 400");
    expect(m).toContain("Modelo desejado: iPhone 15");
    expect(m).toContain("Quero fechar o plano mensal.");
  });
  it("quero meu iPhone junta as duas formas de pagamento", () => {
    const m = mensagemWhatsapp({ funil: "quero_meu_iphone", respostas: { objetivo: "trocar", possuiIphone: true, modeloAtual: "iPhone 11", entrada: "iphone_usado", pagamentos: ["pix", "entrada_cartao"], modeloDesejado: "iphone_pro" } }, "Bia");
    expect(m).toContain("Forma de pagamento: Pix à vista e Entrada + parcelas no cartão");
    expect(m).toContain("Já possui iPhone: Sim (iPhone 11)");
  });
  it("troca fala da avaliação presencial", () => {
    const m = mensagemWhatsapp({ funil: "troque_seu_iphone", respostas: { modeloAtual: "iPhone 13 128GB", modeloDesejado: "iphone_16", diferenca: "1000_1500" } }, "Caio");
    expect(m).toContain("iPhone que tenho hoje: iPhone 13 128GB");
    expect(m).toContain("avaliação presencial");
  });
});

describe("validação do servidor", () => {
  const base = { nome: "Ana Souza", whatsapp: "(34) 99999-1234", consentimento: true, eventId: EVENT_ID };
  it("aceita até 2 formas de pagamento e recusa 3", () => {
    const r = { objetivo: "primeiro", possuiIphone: false, entrada: "sem_entrada", modeloDesejado: "nao_decidi" };
    expect(leadFunilSchema.safeParse({ ...base, funil: "quero_meu_iphone", respostas: { ...r, pagamentos: ["pix", "boleto"] } }).success).toBe(true);
    expect(leadFunilSchema.safeParse({ ...base, funil: "quero_meu_iphone", respostas: { ...r, pagamentos: ["pix", "boleto", "cartao"] } }).success).toBe(false);
    expect(leadFunilSchema.safeParse({ ...base, funil: "quero_meu_iphone", respostas: { ...r, pagamentos: [] } }).success).toBe(false);
  });
  it("exige consentimento e opção válida", () => {
    const respostas = { entrada: "900", temUsado: false, mensal: "300_400", modeloDesejado: "iphone_13" };
    expect(leadFunilSchema.safeParse({ ...base, funil: "iphone_boleto", respostas }).success).toBe(true);
    expect(leadFunilSchema.safeParse({ ...base, consentimento: false, funil: "iphone_boleto", respostas }).success).toBe(false);
    expect(leadFunilSchema.safeParse({ ...base, funil: "iphone_boleto", respostas: { ...respostas, entrada: "50_mil" } }).success).toBe(false);
  });
  it("lead qualificado nunca depende de aprovação, só do perfil", () => {
    expect(leadQualificado({ funil: "quero_meu_iphone", respostas: { objetivo: "primeiro", possuiIphone: false, entrada: "sem_entrada", pagamentos: ["boleto"], modeloDesejado: "iphone_13" } })).toBe(false);
    expect(leadQualificado({ funil: "quero_meu_iphone", respostas: { objetivo: "primeiro", possuiIphone: false, entrada: "sem_entrada", pagamentos: ["pix"], modeloDesejado: "iphone_13" } })).toBe(true);
    expect(leadQualificado({ funil: "troque_seu_iphone", respostas: { modeloAtual: "iPhone 12", modeloDesejado: "iphone_15", diferenca: "nao_sei" } })).toBe(true);
  });
});
