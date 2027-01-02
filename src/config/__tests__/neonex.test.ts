import { describe, it, expect } from "vitest";
import {
  campoLocalParaIso,
  descricaoMudancaEtapa,
  ehEtapa,
  isoParaCampoLocal,
  normalizarClienteNeonex,
  proximoCompromisso,
} from "../neonex";

describe("normalizarClienteNeonex", () => {
  it("exige nome", () => {
    expect(normalizarClienteNeonex({ nome: "  " })).toEqual({ ok: false, erro: "Informe o nome do cliente." });
  });
  it("limpa espaços, vazio vira null e etapa padrão é novo", () => {
    const r = normalizarClienteNeonex({ nome: " Ana ", empresa: "", ramo: " Restaurante " });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.nome).toBe("Ana");
    expect(r.dados.empresa).toBeNull();
    expect(r.dados.ramo).toBe("Restaurante");
    expect(r.dados.etapa).toBe("novo");
  });
  it("recusa etapa desconhecida e ignora faixa inválida", () => {
    expect(normalizarClienteNeonex({ nome: "Ana", etapa: "ganho" }).ok).toBe(false);
    const r = normalizarClienteNeonex({ nome: "Ana", faixa_orcamento: "mil" });
    expect(r.ok && r.dados.faixa_orcamento).toBeNull();
  });
  it("motivo de perda só fica quando a etapa é perdido", () => {
    const a = normalizarClienteNeonex({ nome: "Ana", etapa: "novo", motivo_perda: "caro" });
    const b = normalizarClienteNeonex({ nome: "Ana", etapa: "perdido", motivo_perda: "caro" });
    expect(a.ok && a.dados.motivo_perda).toBeNull();
    expect(b.ok && b.dados.motivo_perda).toBe("caro");
  });
  it("datas inválidas viram null", () => {
    const r = normalizarClienteNeonex({ nome: "Ana", data_call: "amanhã", data_entrega: "22/12/2026" });
    expect(r.ok && r.dados.data_call).toBeNull();
    expect(r.ok && r.dados.data_entrega).toBeNull();
  });
});

describe("horário de Brasília nos campos", () => {
  it("ida e volta sem mudar a hora", () => {
    const iso = campoLocalParaIso("2026-12-22T14:30");
    expect(iso).toBe("2026-12-22T17:30:00.000Z");
    expect(isoParaCampoLocal(iso)).toBe("2026-12-22T14:30");
  });
  it("valor vazio ou ruim", () => {
    expect(campoLocalParaIso("")).toBeNull();
    expect(isoParaCampoLocal(null)).toBe("");
  });
});

describe("proximoCompromisso", () => {
  const base = { data_call: "2026-12-22T17:00:00Z", data_call_nhew: null, data_visita: null, data_entrega: null };
  it("mostra a data da etapa atual", () => {
    expect(proximoCompromisso({ ...base, etapa: "call_marcada" })?.rotulo).toBe("Call");
    expect(proximoCompromisso({ ...base, etapa: "call_nhew" })).toBeNull();
    expect(proximoCompromisso({ ...base, etapa: "novo" })).toBeNull();
  });
});

describe("etapas", () => {
  it("reconhece as etapas do quadro", () => {
    expect(ehEtapa("visita_integracao")).toBe(true);
    expect(ehEtapa("qualquer")).toBe(false);
    expect(descricaoMudancaEtapa("novo", "call_marcada")).toBe("Etapa: Novo → Call marcada");
    expect(descricaoMudancaEtapa(null, "novo")).toBe("Cadastrado em Novo");
  });
});
