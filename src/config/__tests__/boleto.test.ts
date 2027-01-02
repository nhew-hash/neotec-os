import { describe, expect, it } from "vitest";
import { chaveModelo, condicaoPlano, menorParcela, modeloPlanoPorNome, modelosDestaque, modelosQueCabem, montarTabelaPlano } from "../boleto";
import { boletoAtendeRequisito, caucaoNaoAlcanca, mensagemWhatsapp, rotuloCaucao, rotuloModeloBoleto, valorCaucao } from "@/services/funis/funis";
import { leadFunilSchema } from "@/services/funis/funis.schema";

// Tabela aprovada pelo dono em 02/01/2027 (Crediário, modalidade neoloc). O "entrada" do banco é o caução.
const linhas = [
  ["iPhone 11", 400, 6, 300], ["iPhone 12", 600, 6, 350], ["iPhone 13", 900, 12, 350], ["iPhone 14", 1200, 12, 350],
  ["iPhone 15", 1600, 12, 350], ["iPhone 13 Pro Max", 1600, 12, 350], ["iPhone 14 Pro Max", 1900, 12, 400],
  ["iPhone 15 Pro", 2000, 12, 400], ["iPhone 15 Pro Max", 2200, 12, 450], ["iPhone 16", 2500, 12, 400],
  ["iPhone 16 Pro", 2700, 12, 500], ["iPhone 16 Pro Max", 3000, 12, 600], ["iPhone 17", 3000, 12, 500],
  ["iPhone 17 Pro Max", 4000, 12, 700], ["iPhone 18 Pro Max", 7000, 12, 800],
].map(([modelo, entrada, parcelas, valor_parcela]) => ({ modelo: String(modelo), entrada: String(entrada), parcelas: Number(parcelas), valor_parcela: String(valor_parcela) }));
const tabela = montarTabelaPlano(linhas);

describe("tabela do plano mensal (vem do Crediário)", () => {
  it("lê a tabela do banco com caução e parcela por modelo", () => {
    expect(tabela).toHaveLength(15);
    expect(chaveModelo("iPhone 13 Pro Max")).toBe("iphone_13_pro_max");
    const pm13 = tabela.find((m) => m.valor === "iphone_13_pro_max")!;
    expect(condicaoPlano(pm13)).toBe("caução de R$ 1.600 + 12x de R$ 350");
    expect(menorParcela(tabela)).toBe(300);
    expect(montarTabelaPlano([{ modelo: "iPhone X", entrada: "0", parcelas: 12, valor_parcela: "100" }])).toHaveLength(0);
  });

  it("acha o modelo pelo nome do produto, sem confundir Pro, Pro Max, Plus e 16e", () => {
    expect(modeloPlanoPorNome(tabela, "iPhone 15 Pro Max 256GB Seminovo")?.valor).toBe("iphone_15_pro_max");
    expect(modeloPlanoPorNome(tabela, "iPhone 15 Pro 128GB")?.valor).toBe("iphone_15_pro");
    expect(modeloPlanoPorNome(tabela, "iPhone 13 128GB")?.valor).toBe("iphone_13");
    expect(modeloPlanoPorNome(tabela, "iPhone 13 Pro 128GB")).toBeNull(); // 13 Pro não está na tabela
    expect(modeloPlanoPorNome(tabela, "iPhone 14 Plus")).toBeNull();
    expect(modeloPlanoPorNome(tabela, "iPhone 16e")).toBeNull();
    expect(modeloPlanoPorNome(tabela, "iPhone 11 64GB")?.valor).toBe("iphone_11");
    expect(modeloPlanoPorNome(tabela, "Galaxy S24")).toBeNull();
    expect(modeloPlanoPorNome([], "iPhone 13")).toBeNull();
  });

  it("destaques e modelos que cabem no caução", () => {
    expect(modelosDestaque(tabela).map((m) => m.valor)).toEqual(["iphone_17_pro_max", "iphone_16_pro_max", "iphone_13_pro_max"]);
    expect(modelosQueCabem(tabela, 1000).map((m) => m.valor)).toEqual(["iphone_13", "iphone_12", "iphone_11"]);
    expect(modelosQueCabem(tabela, 300)).toEqual([]);
  });
});

describe("caução no simulador (regra do dono, 02/01/2027)", () => {
  it("R$ 300 num 15 Pro Max: avisa que não alcança e não lista nada; diz o menor caução", () => {
    const r = caucaoNaoAlcanca({ entrada: "300", temUsado: false, modeloDesejado: "iphone_15_pro_max" }, tabela)!;
    expect(r.mensagem).toMatch(/com R\$ 300 de caução não dá pra pegar o iPhone 15 Pro Max: o caução dele é R\$ 2\.200/);
    expect(r.mensagem).toMatch(/menor caução hoje é o do iPhone 11: R\$ 400/);
    expect(r.cabem).toEqual([]);
  });
  it("R$ 1.000 num 17 Pro Max: lista os que cabem", () => {
    const r = caucaoNaoAlcanca({ entrada: "1000", temUsado: false, modeloDesejado: "iphone_17_pro_max" }, tabela)!;
    expect(r.cabem.map((m) => m.rotulo)).toEqual(["iPhone 13", "iPhone 12", "iPhone 11"]);
  });
  it("alcança, tem usado ou modelo fora da tabela: sem aviso", () => {
    expect(caucaoNaoAlcanca({ entrada: "1600", temUsado: false, modeloDesejado: "iphone_13_pro_max" }, tabela)).toBeNull();
    expect(caucaoNaoAlcanca({ entrada: "300", temUsado: true, modeloDesejado: "iphone_17_pro_max" }, tabela)).toBeNull();
    expect(caucaoNaoAlcanca({ entrada: "300", temUsado: false, modeloDesejado: "outro" }, tabela)).toBeNull();
  });
  it("requisito: caução do modelo; sem modelo, a partir de R$ 600", () => {
    expect(boletoAtendeRequisito({ entrada: "400", temUsado: false, modeloDesejado: "iphone_11" }, tabela)).toBe(true);
    expect(boletoAtendeRequisito({ entrada: "500", temUsado: false, modeloDesejado: "outro" }, tabela)).toBe(false);
    expect(boletoAtendeRequisito({ entrada: "600", temUsado: false, modeloDesejado: "outro" }, tabela)).toBe(true);
    expect(valorCaucao("1500_1999")).toBe(1500); // leads antigos
    expect(rotuloCaucao("1600")).toBe("R$ 1.600");
    expect(rotuloModeloBoleto("iphone_15_pro_max")).toBe("iPhone 15 Pro Max");
  });
  it("a mensagem do WhatsApp leva o caução e a condição da tabela", () => {
    const m = mensagemWhatsapp({ funil: "iphone_boleto", respostas: { entrada: "1600", temUsado: false, mensal: "300_400", modeloDesejado: "iphone_13_pro_max" } }, "Ana", tabela);
    expect(m).toMatch(/Caução: R\$ 1\.600/);
    expect(m).toMatch(/Condição da tabela: caução de R\$ 1\.600 \+ 12x de R\$ 350\/mês/);
    expect(m).not.toMatch(/Entrada:/);
  });
  it("o formulário aceita caução em reais e modelo da tabela", () => {
    const base = { nome: "Ana", whatsapp: "34999999999", consentimento: true, eventId: "2f1c6f2e-8d7a-4b1a-9a63-1c2d3e4f5a6b" };
    const respostas = { entrada: "1600", temUsado: false, mensal: "300_400", modeloDesejado: "iphone_13_pro_max" };
    expect(leadFunilSchema.safeParse({ ...base, funil: "iphone_boleto", respostas }).success).toBe(true);
    expect(leadFunilSchema.safeParse({ ...base, funil: "iphone_boleto", respostas: { ...respostas, entrada: "600_999" } }).success).toBe(false);
    expect(leadFunilSchema.safeParse({ ...base, funil: "iphone_boleto", respostas: { ...respostas, modeloDesejado: "<script>" } }).success).toBe(false);
  });
});
