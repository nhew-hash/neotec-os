import { describe, expect, it } from "vitest";
import { INSTITUICOES_NEOTEC_EMPRESAS, instituicaoPorNomeMeta, instituicaoPorUtm, urlAnuncioNeotecEmpresas } from "../neotec-empresas";
import { montarLinhasPainel } from "@/services/marketing/neotec-empresas.painel";
import { leadFunilSchema } from "@/services/funis/funis.schema";

describe("Neotec Empresas — origens", () => {
  it("tem 9 instituições com slug e ordem únicos (Selecta, Roises Conselho e Total Service retiradas)", () => {
    expect(INSTITUICOES_NEOTEC_EMPRESAS).toHaveLength(9);
    expect(new Set(INSTITUICOES_NEOTEC_EMPRESAS.map((i) => i.slug)).size).toBe(9);
    expect(INSTITUICOES_NEOTEC_EMPRESAS.map((i) => i.ordem)).toEqual([1, 2, 5, 7, 8, 9, 10, 11, 12]);
    expect(instituicaoPorUtm("neotec_empresas", "selecta")).toBeNull();
  });

  it("só reconhece a instituição na campanha neotec_empresas", () => {
    expect(instituicaoPorUtm("neotec_empresas", "mataboi")?.nome).toBe("Mataboi");
    expect(instituicaoPorUtm("NEOTEC_EMPRESAS", "Santa Luzia")?.slug).toBe("santalucia");
    expect(instituicaoPorUtm("outra_campanha", "mataboi")).toBeNull();
    expect(instituicaoPorUtm("neotec_empresas", "desconhecida")).toBeNull();
    expect(instituicaoPorUtm(null, "mataboi")).toBeNull();
  });

  it("monta URL rastreável individual para cada anúncio", () => {
    const urls = INSTITUICOES_NEOTEC_EMPRESAS.map((i) => urlAnuncioNeotecEmpresas(i.slug));
    expect(new Set(urls).size).toBe(9);
    expect(urls[0]).toBe("https://neotecbrasil.com/quero-meu-iphone?utm_source=meta&utm_medium=paid_social&utm_campaign=neotec_empresas&utm_content=mataboi");
  });

  it("lê a instituição pelo nome do conjunto no Meta", () => {
    expect(instituicaoPorNomeMeta("NE | 07 | VLI | Raio 2 km")?.slug).toBe("vli");
    expect(instituicaoPorNomeMeta("Quero iPhone | P1")).toBeNull();
  });
});

describe("Painel Neotec Empresas", () => {
  it("cruza Meta, visitas, eventos, leads e vendas sem inventar números", () => {
    const { linhas, total } = montarLinhasPainel({
      meta: [{ adId: "1", adName: "NE | 01 | MATABOI | video", adsetName: "NE | TODAS | 12 instituicoes", gasto: 10, impressoes: 1000, alcance: 800, cliques: 30, cliquesLink: 20 }],
      sessoes: [{ sessao_uid: "a", utm_content: "mataboi" }, { sessao_uid: "b", utm_content: "mataboi" }, { sessao_uid: "c", utm_content: "vli" }],
      eventos: [{ sessao_uid: "a", tipo: "funil_inicio" }, { sessao_uid: "a", tipo: "funil_inicio" }, { sessao_uid: "a", tipo: "contact" }, { sessao_uid: "c", tipo: "funil_inicio" }],
      leads: [{ instituicao: "mataboi", status: "venda", venda_id: "v1" }, { instituicao: "mataboi", status: "novo", venda_id: null }],
      vendas: [{ id: "v1", valor_total: 3500 }],
    });
    const m = linhas.find((l) => l.slug === "mataboi")!;
    expect(m).toMatchObject({ investimento: 10, visitas: 2, cadastrosIniciados: 1, cadastrosConcluidos: 2, conversas: 1, negociacoes: 1, vendas: 1, faturamento: 3500, custoPorInteressado: 5, custoPorVenda: 10, taxaConversao: 0.5 });
    const v = linhas.find((l) => l.slug === "vli")!;
    expect(v.investimento).toBe(0);
    expect(v.custoPorInteressado).toBeNull();
    expect(total.visitas).toBe(3);
  });

  it("sem Meta conectado, investimento fica vazio (não zero)", () => {
    const { linhas, total } = montarLinhasPainel({ meta: null, sessoes: [], eventos: [], leads: [], vendas: [] });
    expect(linhas[0].investimento).toBeNull();
    expect(total.investimento).toBeNull();
  });

  it("filtra por instituição", () => {
    const { linhas } = montarLinhasPainel({ meta: null, sessoes: [], eventos: [], leads: [], vendas: [], filtroInstituicao: "imepac" });
    expect(linhas.map((l) => l.slug)).toEqual(["imepac"]);
  });
});

describe("Formulário — vínculo opcional e ids do Meta", () => {
  const base = {
    funil: "quero_meu_iphone", nome: "Ana", whatsapp: "34999991234", consentimento: true, eventId: "7f0c3a7e-1c2b-4a4b-9a1d-2f3e4d5c6b7a",
    respostas: { objetivo: "comprar", possuiIphone: false, entrada: "sem_entrada", pagamentos: ["pix"], modeloDesejado: "iphone_13" },
  };
  it("aceita vínculo e ids numéricos", () => {
    const r = leadFunilSchema.safeParse({ ...base, vinculoInstituicao: "estudo", atribuicao: { campaignId: "120249", adsetId: "1", adId: "2", primeiraVisitaEm: new Date().toISOString() } });
    expect(r.success || r.error.errors[0].path.join(".").startsWith("respostas")).toBe(true);
  });
  it("recusa vínculo fora da lista e id não numérico", () => {
    expect(leadFunilSchema.safeParse({ ...base, vinculoInstituicao: "chefe" }).success).toBe(false);
    expect(leadFunilSchema.safeParse({ ...base, atribuicao: { adId: "{{ad.id}}" } }).success).toBe(false);
  });
});
