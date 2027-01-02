import { describe, expect, it } from "vitest";
import { separarListasColadas } from "../separar-listas";
import { processarMensagemFornecedor } from "../orquestrador";
import { FIXTURE_2_REALEZA_APPLE_LACRADOS_V1, FIXTURE_4_REALEZA_ANDROID, FIXTURE_5_REALEZA_PERFUMES, FIXTURE_8_REALEZA_APPLE_SEMINOVOS } from "../__fixtures__/mensagens-reais";

describe("colar várias listas da Realeza de uma vez", () => {
  it("separa mensagens copiadas juntas do WhatsApp (cabeçalho de data e nome)", () => {
    const colado = [
      `[02/01/2027, 10:15] Realeza: ${FIXTURE_2_REALEZA_APPLE_LACRADOS_V1}`,
      `[02/01/2027, 10:16] Realeza: ${FIXTURE_4_REALEZA_ANDROID}`,
      `[10:17, 02/01/2027] +55 34 8431-5628: ${FIXTURE_5_REALEZA_PERFUMES}`,
    ].join("\n");
    const partes = separarListasColadas(colado);
    expect(partes).toHaveLength(3);
    const tipos = partes.map((p) => processarMensagemFornecedor(p, "realeza" as never).tipoLista);
    expect(tipos).toEqual(["apple_lacrados", "android", "perfumes"]);
  });
  it("separa por linha de ---, e sem separador é uma lista só", () => {
    expect(separarListasColadas(`${FIXTURE_8_REALEZA_APPLE_SEMINOVOS}\n---\n${FIXTURE_4_REALEZA_ANDROID}`)).toHaveLength(2);
    expect(separarListasColadas(FIXTURE_4_REALEZA_ANDROID)).toHaveLength(1);
    expect(separarListasColadas("   ")).toEqual([]);
  });
  it("a lista de Android da Realeza é reconhecida", () => {
    const r = processarMensagemFornecedor(FIXTURE_4_REALEZA_ANDROID, "realeza" as never);
    expect(r.classificacao).toBe("lista");
    expect(r.tipoLista).toBe("android");
    expect(r.resultado!.itens.length).toBeGreaterThan(5);
  });
});
