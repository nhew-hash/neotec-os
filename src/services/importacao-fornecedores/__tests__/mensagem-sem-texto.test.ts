import { describe, expect, it } from "vitest";
import { mensagemSemTexto } from "../mensagem-grupo.service";

describe("mensagemSemTexto — lista com foto e legenda entra", () => {
  it("foto ou documento com a lista na legenda tem texto", () => {
    expect(mensagemSemTexto({ tipo: "imagem", conteudo: "Redmi 15 256/8 1199\nPoco x8 256/8 1790" })).toBe(false);
    expect(mensagemSemTexto({ tipo: "documento", conteudo: "iPhone 16 128GB 4999" })).toBe(false);
  });
  it("foto sem legenda, vazio ou áudio não tem texto", () => {
    expect(mensagemSemTexto({ tipo: "imagem", conteudo: "[imagem]" })).toBe(true);
    expect(mensagemSemTexto({ tipo: "texto", conteudo: "  " })).toBe(true);
    expect(mensagemSemTexto({ tipo: "audio", conteudo: "algo" })).toBe(true);
  });
});
