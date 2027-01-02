import { describe, expect, it } from "vitest";
import {
  agruparEscada, bloqueioTransicao, calcularRecuperacao, comporEntrada, cpfValido, diferencaLimite, entradaParcelex, mascararCpf, montarEscada,
  type AparelhoCatalogo, type CondicaoComercial, type ContextoTransicao,
} from "../regras";

// Tabela comercial informada pelo dono (trecho).
const COND: CondicaoComercial[] = [
  { id: "c11", modelo: "iPhone 11", modalidade: "neoloc", entrada: 450, parcelas: 6, valorParcela: 300, ativo: true },
  { id: "c12", modelo: "iPhone 12", modalidade: "neoloc", entrada: 600, parcelas: 6, valorParcela: 350, ativo: true },
  { id: "c13", modelo: "iPhone 13", modalidade: "neoloc", entrada: 900, parcelas: 12, valorParcela: 350, ativo: true },
  { id: "c14", modelo: "iPhone 14", modalidade: "neoloc", entrada: 1200, parcelas: 12, valorParcela: 350, ativo: true },
  { id: "c15", modelo: "iPhone 15", modalidade: "neoloc", entrada: 1600, parcelas: 12, valorParcela: 350, ativo: true },
  { id: "c16", modelo: "iPhone 16", modalidade: "neoloc", entrada: 2500, parcelas: 12, valorParcela: 400, ativo: true },
];
const ap = (id: string, modelo: string, disp: AparelhoCatalogo["disponibilidade"] = "em_estoque"): AparelhoCatalogo => ({ id, tipo: "seminovo", modelo, armazenamento: "128GB", cor: null, condicao: null, disponibilidade: disp, prazoReposicaoDias: null, ativo: true });
const APARELHOS = [ap("a11", "iPhone 11"), ap("a12", "iPhone 12"), ap("a13", "iPhone 13"), ap("a14", "iPhone 14", "sob_encomenda"), ap("a15", "iPhone 15"), ap("a16", "iPhone 16"), ap("a13pro", "iPhone 13 Pro")];

describe("entrada", () => {
  it("1) R$ 1.000 em dinheiro: sem 1ª parcela extra", () => {
    const e = comporEntrada({ dinheiro: 1000 });
    expect(e).toMatchObject({ total: 1000, composicao: "somente_dinheiro", exigePrimeiraParcela: false });
  });
  it("2) R$ 1.000 + usado de R$ 700 = R$ 1.700, sem 1ª parcela extra", () => {
    const e = comporEntrada({ dinheiro: 1000, usado: 700 });
    expect(e).toMatchObject({ dinheiro: 1000, usado: 700, total: 1700, composicao: "dinheiro_e_usado", exigePrimeiraParcela: false });
  });
  it("3) somente usado: exige a 1ª parcela (NeoLoc)", () => {
    expect(comporEntrada({ usado: 1700 })).toMatchObject({ total: 1700, composicao: "somente_usado", exigePrimeiraParcela: true });
  });
  it("regra do usado não se aplica à Parcelex", () => {
    expect(comporEntrada({ usado: 1700 }, "parcelex").exigePrimeiraParcela).toBe(false);
  });
  it("valores negativos ou vazios viram zero", () => {
    expect(comporEntrada({ dinheiro: -50, usado: null })).toMatchObject({ total: 0, composicao: "sem_entrada" });
  });
});

describe("escada de upgrade", () => {
  it("R$ 1.000 e R$ 350/mês: 13 cabe; 14 falta R$ 200; 15 falta R$ 600; 16 com parcela acima", () => {
    const escada = montarEscada(APARELHOS, COND, { entradaTotal: 1000, capacidadeMensal: 350 });
    const por = Object.fromEntries(escada.map((o) => [o.aparelho.id, o]));
    expect(por.a13).toMatchObject({ faixa: "cabe", faltaEntrada: 0, sobraEntrada: 100, parcelaCabe: true });
    expect(por.a14).toMatchObject({ faixa: "mais_200", faltaEntrada: 200, disponivelParaVenda: false });
    expect(por.a15).toMatchObject({ faixa: "acima", faltaEntrada: 600 });
    expect(por.a16).toMatchObject({ parcelaCabe: false, excessoParcela: 50 });
    // Sem condição cadastrada (13 Pro) não entra — não se inventa condição.
    expect(por.a13pro).toBeUndefined();
    // Dentro do orçamento, o melhor aparelho primeiro; depois upgrades por proximidade; parcela acima por último.
    expect(escada.map((o) => o.aparelho.id)).toEqual(["a13", "a12", "a11", "a14", "a15", "a16"]);
  });
  it("5) orçamento mensal abaixo da parcela: nada some, tudo vem marcado", () => {
    const escada = montarEscada(APARELHOS, COND, { entradaTotal: 3000, capacidadeMensal: 250 });
    expect(escada.every((o) => !o.parcelaCabe)).toBe(true);
    expect(agruparEscada(escada).map((g) => g.faixa)).toEqual(["parcela_acima"]);
  });
  it("6) orçamento suficiente: tudo cabe", () => {
    const escada = montarEscada(APARELHOS, COND, { entradaTotal: 2500, capacidadeMensal: 400 });
    expect(escada.every((o) => o.faixa === "cabe" && o.parcelaCabe)).toBe(true);
  });
  it("não recalcula a condição: total = entrada + parcelas da tabela", () => {
    const [o] = montarEscada([ap("a13", "iPhone 13")], COND, { entradaTotal: 0, capacidadeMensal: 1000 });
    expect(o.totalCondicao).toBe(900 + 12 * 350);
  });
  it("aparelho indisponível ou inativo não aparece", () => {
    const escada = montarEscada([ap("x", "iPhone 13", "indisponivel"), { ...ap("y", "iPhone 13"), ativo: false }], COND, { entradaTotal: 5000, capacidadeMensal: 5000 });
    expect(escada).toHaveLength(0);
  });
});

describe("Parcelex", () => {
  it("7) aprova sem entrada: Neotec aplica a entrada comercial", () => {
    expect(entradaParcelex({ resultado: "aprovado", limite: 4000, entradaExigida: 0 }, 900)).toEqual({ valor: 900, origem: "neotec" });
  });
  it("8) exige entrada: vale a da Parcelex", () => {
    expect(entradaParcelex({ resultado: "aprovado", limite: 4000, entradaExigida: 1200 }, 900)).toEqual({ valor: 1200, origem: "parcelex" });
  });
  it("9) limite menor que o aparelho: mostra a diferença", () => {
    expect(diferencaLimite(5000, 1000, 3500)).toBe(500);
    expect(diferencaLimite(4000, 1000, 3500)).toBe(0);
  });
});

describe("recuperação do capital", () => {
  it("16) banco antecipa com desconto: conta o líquido", () => {
    const r = calcularRecuperacao(3000, [
      { natureza: "entrada_dinheiro", valorBruto: 1000, taxa: 0, confirmado: true },
      { natureza: "antecipacao", valorBruto: 2100, taxa: 210, confirmado: true },
    ]);
    expect(r).toMatchObject({ recebido: 2890, falta: 110, classe: "aceitavel", percentual: 96.3 });
  });
  it("17) antecipação ainda não disponibilizada: não conta como recebida", () => {
    const r = calcularRecuperacao(3000, [
      { natureza: "entrada_dinheiro", valorBruto: 1000, taxa: 0, confirmado: true },
      { natureza: "antecipacao", valorBruto: 2100, taxa: 210, confirmado: false },
    ]);
    expect(r).toMatchObject({ recebido: 1000, previsto: 1890, falta: 2000, classe: "atencao", faltaSePrevistoEntrar: 110 });
  });
  it("100% ou mais é ideal", () => {
    expect(calcularRecuperacao(1000, [{ natureza: "entrada_dinheiro", valorBruto: 1200, taxa: 0, confirmado: true }]).classe).toBe("ideal");
  });
});

describe("status", () => {
  const ok: ContextoTransicao = { aprovado: true, consentimento: true, contratoAssinado: true, primeiraParcelaPendente: false, usadoPendente: false, aparelhoRecebido: true };
  it("11) sem autorização não entra em análise", () => {
    expect(bloqueioTransicao("aguardando_autorizacao", "analise_em_andamento", { ...ok, consentimento: false })).toMatch(/autorização/);
  });
  it("simulação não vira contratação sem aprovação", () => {
    expect(bloqueioTransicao("simulacao_concluida", "aguardando_assinatura", { ...ok, aprovado: false })).toMatch(/aprovação/);
  });
  it("12) sem contrato assinado não conclui a venda", () => {
    expect(bloqueioTransicao("aguardando_retirada", "venda_concluida", { ...ok, contratoAssinado: false })).toMatch(/contrato/);
  });
  it("15) usado pendente (ou com divergência) segura a conclusão", () => {
    expect(bloqueioTransicao("aguardando_retirada", "venda_concluida", { ...ok, usadoPendente: true })).toMatch(/usado/);
  });
  it("somente usado: 1ª parcela pendente segura a conclusão", () => {
    expect(bloqueioTransicao("aguardando_retirada", "venda_concluida", { ...ok, primeiraParcelaPendente: true })).toMatch(/1ª parcela/);
  });
  it("18) cancelar é sempre possível, reabrir não", () => {
    expect(bloqueioTransicao("aparelho_encomendado", "cancelado", ok)).toBeNull();
    expect(bloqueioTransicao("cancelado", "aprovado", ok)).toMatch(/cancelado/);
  });
});

describe("CPF", () => {
  it("valida dígitos e mascara", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("529.982.247-26")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(mascararCpf("52998224725")).toBe("***.982.247-**");
  });
});
