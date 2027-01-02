import { describe, expect, it } from "vitest";
import { montarPrimeiraMensagemPlano, podeMandarPrimeiraMensagem, primeiroNome } from "../primeira-mensagem-lead";

const pm15 = { valor: "iphone_15_pro_max", rotulo: "iPhone 15 Pro Max", caucao: 2200, parcelas: 12, parcela: 450 };

describe("primeira mensagem do lead do plano mensal", () => {
  it("fala o modelo, o caução e a parcela da tabela, com uma pergunta só", () => {
    const t = montarPrimeiraMensagemPlano({ nome: "ANA paula", modelo: pm15, rotuloModelo: "iPhone 15 Pro Max", caucao: 2500, temUsado: false });
    expect(t).toMatch(/^Oi, Ana! Aqui é a Aline, da Neotec\./);
    expect(t).toMatch(/plano mensal do iPhone 15 Pro Max: caução de R\$ 2\.200 \+ 12x de R\$ 450 por mês/);
    expect(t).toMatch(/caução de R\$ 2\.500 que você informou/);
    expect(t).toMatch(/seminovos, testados e revisados/);
    expect(t.match(/\?/g)).toHaveLength(1);
    expect(t).not.toMatch(/comprar|locação|aluguel|análise/i);
  });
  it("com usado, fala que entra no caução; modelo fora da tabela não inventa preço", () => {
    expect(montarPrimeiraMensagemPlano({ nome: "Bia", modelo: pm15, rotuloModelo: "iPhone 15 Pro Max", caucao: 0, temUsado: true })).toMatch(/usado pode entrar no caução/);
    const t = montarPrimeiraMensagemPlano({ nome: "", modelo: null, rotuloModelo: "Outro modelo", caucao: 800, temUsado: false });
    expect(t).toMatch(/^Oi! Aqui é a Aline/);
    expect(t).not.toMatch(/R\$/);
    expect(primeiroNome("  joão  silva")).toBe("João");
  });
  it("travas: IA desligada, teste, não contatar, pausada, número da equipe e repetida em 12h", () => {
    const base = { iaAtiva: true, modoTeste: false, naoContatar: false, iaPausada: false, numeroInterno: false, ultimaPrimeiraMensagemEm: null, agora: new Date("2027-01-02T12:00:00Z") };
    expect(podeMandarPrimeiraMensagem(base)).toBeNull();
    expect(podeMandarPrimeiraMensagem({ ...base, iaAtiva: false })).toBe("ia_desligada");
    expect(podeMandarPrimeiraMensagem({ ...base, modoTeste: true })).toBe("modo_teste");
    expect(podeMandarPrimeiraMensagem({ ...base, naoContatar: true })).toBe("nao_contatar");
    expect(podeMandarPrimeiraMensagem({ ...base, iaPausada: true })).toBe("ia_pausada");
    expect(podeMandarPrimeiraMensagem({ ...base, numeroInterno: true })).toBe("numero_interno");
    expect(podeMandarPrimeiraMensagem({ ...base, ultimaPrimeiraMensagemEm: new Date("2027-01-02T02:00:00Z") })).toBe("ja_enviada");
    expect(podeMandarPrimeiraMensagem({ ...base, ultimaPrimeiraMensagemEm: new Date("2027-01-01T20:00:00Z") })).toBeNull();
  });
});
