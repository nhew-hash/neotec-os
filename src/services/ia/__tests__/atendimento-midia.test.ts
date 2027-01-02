import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn(() => ({ eq: async () => ({ error: null }) }));
const download = vi.fn(async () => ({ data: new Blob(["x"]), error: null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => ({ download }) }, from: () => ({ update }) }),
}));

import { lerMidiasDoCliente, midiasParaLer, nomeDoAudio, type MensagemComMidia } from "../atendimento-midia.service";
import { montarTranscricao } from "../atendimento-contexto.service";
import { extensaoPorMimeType } from "@/services/whatsapp/whatsapp-midia.service";

const m = (id: string, extra: Partial<MensagemComMidia> = {}): MensagemComMidia => ({
  id, direcao: "entrada", tipo: "audio", conteudo: "[audio]", criado_em: "2026-12-28T13:00:00Z", url_midia: "c/1.ogg; codecs=opus", ...extra,
});

describe("áudio e foto do cliente", () => {
  beforeEach(() => vi.stubEnv("OPENAI_API_KEY", "teste"));
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); update.mockClear(); });

  it("só lê mídia recebida que ainda não tem texto", () => {
    expect(midiasParaLer([m("1"), m("2", { direcao: "saida" }), m("3", { transcricao_midia: "oi" }), m("4", { url_midia: null }), m("5", { tipo: "documento" })]).map((x) => x.id)).toEqual(["1"]);
  });

  it("extensão limpa no arquivo novo e no antigo", () => {
    expect(extensaoPorMimeType("audio/ogg; codecs=opus")).toBe("ogg");
    expect(nomeDoAudio("c/1.ogg; codecs=opus")).toBe("audio.ogg");
  });

  it("transcreve, grava e a IA vê o texto", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ text: "Quanto tá o 13?" }))));
    const lista = [m("1")];
    await lerMidiasDoCliente(lista);
    expect(update).toHaveBeenCalledWith({ transcricao_midia: "Quanto tá o 13?" });
    expect(montarTranscricao(lista, () => false)).toContain("[áudio: Quanto tá o 13?]");
  });

  it("se a leitura falha, não derruba e a IA sabe que não ouviu", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "x" } }), { status: 500 })));
    const lista = [m("1")];
    await lerMidiasDoCliente(lista);
    expect(update).not.toHaveBeenCalled();
    expect(montarTranscricao(lista, () => false)).toContain("não foi possível ouvir");
  });
});
