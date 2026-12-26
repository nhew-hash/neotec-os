import { describe, it, expect } from "vitest";
import {
  ANUNCIOS_NEONEX,
  afirmaSerHumano,
  identificarAnuncio,
  lerDisponibilidade,
  mencionaPreco,
  mesclarDados,
  montarPromptSistemaNeonex,
  montarPromptUsuarioNeonex,
  paraWhatsapp,
  pediuParaParar,
  proximosHorariosLivres,
  rotuloHorario,
  validarDecisaoNeonex,
  DADOS_VAZIOS,
} from "../neonex-anuncios";

describe("identificarAnuncio", () => {
  it("reconhece a mensagem rápida de cada anúncio", () => {
    for (const a of ANUNCIOS_NEONEX) expect(identificarAnuncio(a.mensagemRapida)).toBe(a.id);
  });
  it("as mensagens rápidas não se confundem entre si", () => {
    const rapidas = ANUNCIOS_NEONEX.map((a) => a.mensagemRapida);
    expect(new Set(rapidas).size).toBe(rapidas.length);
  });
  it("aguenta acento, caixa e pontuação diferentes", () => {
    expect(identificarAnuncio("oi quero um SITE pra minha empresa!!")).toBe("site");
  });
  it("cai nas palavras-chave quando a pessoa escreve do jeito dela", () => {
    expect(identificarAnuncio("Boa noite, tenho uma pizzaria e quero vender pelo delivery")).toBe("restaurante");
    expect(identificarAnuncio("quero um robô pra responder criente")).toBe("robo_crm");
    expect(identificarAnuncio("vocês fazem gestão de tráfego?")).toBe("trafego");
    expect(identificarAnuncio("preciso de agendamento pro meu salão")).toBe("agendamento");
  });
  it("sem pista: null", () => {
    expect(identificarAnuncio("Oi, boa tarde")).toBeNull();
    expect(identificarAnuncio("")).toBeNull();
  });
});

describe("horários da call", () => {
  const disp = lerDisponibilidade({ dias: [1, 2, 3, 4, 5], janelas: [{ inicio: "09:00", fim: "11:00" }, { inicio: "14:00", fim: "17:00" }], duracaoMin: 30, antecedenciaHoras: 2 })!;

  it("config vazia ou inválida vira null", () => {
    expect(lerDisponibilidade(null)).toBeNull();
    expect(lerDisponibilidade({ dias: [], janelas: [] })).toBeNull();
    expect(lerDisponibilidade({ dias: [1], janelas: [{ inicio: "10:00", fim: "09:00" }] })).toBeNull();
  });

  it("um horário por dia útil, pulando fim de semana", () => {
    // Sexta 26/12/2026 15:00 em Brasília (18:00Z): antecedência de 2h deixa 17h de fora (fim 17:00).
    const livres = proximosHorariosLivres(new Date("2026-12-26T18:00:00Z"), disp, [], 3);
    expect(livres.map(rotuloHorario)).toEqual(["segunda, 28/12 às 9h", "terça, 29/12 às 9h", "quarta, 30/12 às 9h"]);
  });

  it("respeita a antecedência no mesmo dia", () => {
    // Segunda 28/12 09:10 em Brasília: 11h ainda cabe? 09:10+2h = 11:10 → janela da manhã fechou, vai pra 14h.
    const [primeiro] = proximosHorariosLivres(new Date("2026-12-28T12:10:00Z"), disp, [], 1);
    expect(rotuloHorario(primeiro)).toBe("segunda, 28/12 às 14h");
  });

  it("pula horário já ocupado por outra call", () => {
    const ocupado = "2026-12-28T12:00:00.000Z"; // segunda 9h
    const [primeiro] = proximosHorariosLivres(new Date("2026-12-26T18:00:00Z"), disp, [ocupado], 1);
    expect(rotuloHorario(primeiro)).toBe("segunda, 28/12 às 9h30");
  });
});

describe("travas da decisão", () => {
  const ctx = { horariosOferecidos: ["2026-12-28T12:00:00.000Z"], mensagemCliente: "pode ser segunda", anuncioAtual: "site" as const };

  it("JSON quebrado: null (quem chama escala pra pessoa)", () => {
    expect(validarDecisaoNeonex("não é json", ctx)).toBeNull();
    expect(validarDecisaoNeonex(JSON.stringify({ resposta: "" }), ctx)).toBeNull();
  });

  it("só aceita horário que foi oferecido", () => {
    const ok = validarDecisaoNeonex(JSON.stringify({ resposta: "Fechado!", horario_escolhido: "2026-12-28T09:00:00-03:00" }), ctx)!;
    expect(ok.horario_escolhido).toBe("2026-12-28T12:00:00.000Z");
    const inventado = validarDecisaoNeonex(JSON.stringify({ resposta: "Fechado!", horario_escolhido: "2026-12-29T12:00:00.000Z" }), ctx)!;
    expect(inventado.horario_escolhido).toBeNull();
  });

  it("troca resposta com preço", () => {
    expect(mencionaPreco("Fica R$ 2.000 a implantação")).toBe(true);
    expect(mencionaPreco("dou 10% de desconto")).toBe(true);
    expect(mencionaPreco("A call dura 30 minutos")).toBe(false);
    const d = validarDecisaoNeonex(JSON.stringify({ resposta: "O site sai por R$ 1500" }), ctx)!;
    expect(mencionaPreco(d.resposta)).toBe(false);
    expect(d.resposta).toContain("call");
  });

  it("nunca deixa dizer que é gente", () => {
    expect(afirmaSerHumano("Não sou robô não, rs")).toBe(true);
    expect(afirmaSerHumano("Sou uma pessoa de verdade")).toBe(true);
    expect(afirmaSerHumano("Sou a assistente virtual da Neonex")).toBe(false);
    const d = validarDecisaoNeonex(JSON.stringify({ resposta: "Não sou robô, pode ficar tranquilo" }), ctx)!;
    expect(d.resposta).toContain("assistente virtual");
    expect(d.precisa_humano).toBe(true);
  });

  it("parar contato só com pedido explícito", () => {
    expect(pediuParaParar("não tenho interesse")).toBe(false);
    expect(pediuParaParar("para de me mandar mensagem")).toBe(true);
    expect(pediuParaParar("SAIR")).toBe(true);
    const d = validarDecisaoNeonex(JSON.stringify({ resposta: "Tudo bem!", parar_contato: true }), { ...ctx, mensagemCliente: "não quero agora" })!;
    expect(d.parar_contato).toBe(false);
  });

  it("anúncio inválido mantém o atual", () => {
    const d = validarDecisaoNeonex(JSON.stringify({ resposta: "Oi", anuncio: "padaria" }), ctx)!;
    expect(d.anuncio).toBe("site");
  });

  it("tira markdown que o WhatsApp mostraria cru", () => {
    expect(paraWhatsapp("## Oi\n**Neonex**")).toBe("Oi\n*Neonex*");
  });
});

describe("dados e prompt", () => {
  it("mescla sem apagar o que já sabia", () => {
    const antes = { ...DADOS_VAZIOS, nome: "Ana", cidade: "Araguari" };
    const out = mesclarDados(antes, { ...DADOS_VAZIOS, ramo: "Pizzaria" });
    expect(out).toMatchObject({ nome: "Ana", cidade: "Araguari", ramo: "Pizzaria" });
  });

  it("prompt traz as regras que não mudam e os horários com o ISO", () => {
    const sistema = montarPromptSistemaNeonex({ nomeResponsavel: "Nhew" });
    expect(sistema).toContain("Nunca fale preço");
    expect(sistema).toContain("Nunca diga que é uma pessoa");
    expect(sistema).toContain("Shopping dos Espetos");
    for (const parte of ["QR Code na mesa", "IA no WhatsApp", "site próprio", "cada setor", "iFood e 99Food"]) expect(sistema).toContain(parte);
    expect(sistema).toContain("não diga que já roda no Shopping dos Espetos");
    const usuario = montarPromptUsuarioNeonex({
      anuncio: "restaurante", dados: DADOS_VAZIOS, callMarcada: null,
      horariosLivres: ["2026-12-28T12:00:00.000Z"], historico: [], mensagemNova: "oi",
    });
    expect(usuario).toContain("segunda, 28/12 às 9h = 2026-12-28T12:00:00.000Z");
  });
});
