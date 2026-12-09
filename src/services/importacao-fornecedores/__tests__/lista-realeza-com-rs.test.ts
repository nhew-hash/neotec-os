import { describe, expect, it } from "vitest";
import { processarMensagemFornecedor } from "../orquestrador";

// Listas reais da Realeza de 08/12/2026: o fornecedor passou a escrever
// "R$" (às vezes colado no emoji) e "—" antes do preço. Antes, essas linhas
// eram descartadas como "comentário" e não entravam no site.
const LACRADOS = `*IPHONE*

iPhone 13 128GB⚫️ 3199

iPhone 14 Plus 128GB ⚫️ R$ 3.699

iPhone 17 Pro Max 256GB 🔵🧡R$ 7999
iPhone 17 Pro Max 256GB⚪️R$ 8.199

iPhone 18 Pro 256GB 🔵🟣⚫️⚪️ R$ 8.399`;

const WATCH = `*APPLE WATCH*

Apple Watch SE 2 44mm ⚫️ — R$ 1.780

Apple Watch SE 3 40mm ⚫️ — R$ 1.980
Apple Watch SE 3 40mm ⚪️ — R$ 1.980

Apple Watch Series 11 42mm 🔘— R$ 2.830

Apple Watch Series 11 46mm-🔘— R$ 2.980

Apple Watch Series 12 42mm 🌕 — R$ 2.910
Apple Watch Series 12 42mm ⚫️ R$ 2.910

Apple Watch Ultra 3 49mm ⚫️ R$ 4.600`;

describe("Realeza com preço em R$ e travessão", () => {
  it("iPhones lacrados com R$ colado no emoji entram", () => {
    const r = processarMensagemFornecedor(LACRADOS, "realeza");
    const comentarios = r.resultado?.descartados.filter((d) => d.motivo === "comentario") ?? [];
    expect(comentarios).toEqual([]);
    const pm = r.resultado?.itens.filter((i) => i.modeloCanonico === "iPhone 17 Pro Max") ?? [];
    expect(pm.map((i) => i.precoFornecedor).sort()).toEqual([7999, 7999, 8199]);
  });

  it("Apple Watch com — R$ entram, com cor dos emojis 🔘 e 🌕", () => {
    const r = processarMensagemFornecedor(WATCH, "realeza");
    const comentarios = r.resultado?.descartados.filter((d) => d.motivo === "comentario") ?? [];
    expect(comentarios.map((c) => c.linhaOrigem)).toEqual([]);
    expect(r.resultado?.descartados).toEqual([]);
    const nomes = new Set(r.resultado?.itens.map((i) => i.modeloCanonico));
    expect(nomes).toEqual(new Set(["Apple Watch SE 2 44mm", "Apple Watch SE 3 40mm", "Apple Watch Series 11 42mm", "Apple Watch Series 11 46mm", "Apple Watch Series 12 42mm", "Apple Watch Ultra 3 49mm"]));
    expect(r.resultado?.itens.some((i) => i.cor === "Não informada")).toBe(false);
    // "42mm" não pode virar a cor "Mm"
    expect(r.resultado?.itens.filter((i) => /^mm$/i.test(i.cor))).toEqual([]);
  });
});
