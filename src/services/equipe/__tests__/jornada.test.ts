import { describe, expect, it } from "vitest";
import {
  avaliarBatida, ESCALA_PADRAO, escalaParaJson, interpretarJsonLeitura, itensDoDia, lerEscala, lerRespostaSimples,
  mesmoTelefone, momentoBR, montarAvisoPonto, montarConfirmacaoChecklist, montarTextoChecklist, pendentes, proximoTipo, resumirAtrasos, tiposDoTurno,
} from "../jornada";

const br = (iso: string) => new Date(`${iso}-03:00`);

describe("escala da Julya", () => {
  it("seg/ter/qui/sex com almoço, sábado até 13h, quarta e domingo folga", () => {
    expect(tiposDoTurno(ESCALA_PADRAO[1])).toEqual(["entrada", "saida_almoco", "volta_almoco", "saida"]);
    expect(tiposDoTurno(ESCALA_PADRAO[6])).toEqual(["entrada", "saida"]);
    expect(ESCALA_PADRAO[6]!.saida).toBe(13 * 60);
    expect(ESCALA_PADRAO[3]).toBeNull();
    expect(ESCALA_PADRAO[0]).toBeNull();
  });
  it("ida e volta do banco", () => {
    expect(lerEscala(escalaParaJson(ESCALA_PADRAO))).toEqual(ESCALA_PADRAO);
  });
  it("hora de Brasília", () => {
    expect(momentoBR(br("2027-01-04T09:10:00"))).toEqual({ data: "2027-01-04", diaSemana: 1, minutos: 550 });
  });
});

describe("batida", () => {
  const seg = ESCALA_PADRAO[1]!;
  it("atraso só passa da tolerância de 5 min", () => {
    expect(avaliarBatida(seg, "entrada", 9 * 60 + 5).situacao).toBe("no_horario");
    expect(avaliarBatida(seg, "entrada", 9 * 60 + 10)).toEqual({ situacao: "atraso", minutos: 10, previsto: 540 });
    expect(avaliarBatida(seg, "volta_almoco", 13 * 60 + 20).minutos).toBe(20);
  });
  it("saída antes do horário", () => {
    expect(avaliarBatida(seg, "saida", 17 * 60 + 30)).toEqual({ situacao: "saiu_antes", minutos: 30, previsto: 1080 });
    expect(avaliarBatida(seg, "saida_almoco", 12 * 60 + 2).situacao).toBe("no_horario");
  });
  it("dia de folga fica registrado como folga", () => {
    expect(avaliarBatida(null, "entrada", 600).situacao).toBe("folga");
  });
  it("próxima batida na ordem", () => {
    expect(proximoTipo(seg, [])).toBe("entrada");
    expect(proximoTipo(seg, ["entrada"])).toBe("saida_almoco");
    expect(proximoTipo(ESCALA_PADRAO[6], ["entrada"])).toBe("saida");
    expect(proximoTipo(seg, ["entrada", "saida_almoco", "volta_almoco", "saida"])).toBeNull();
  });
  it("mensagem com atraso e total do mês", () => {
    const texto = montarAvisoPonto({
      tipo: "entrada", hora: 550, resultado: { situacao: "atraso", minutos: 10, previsto: 540 },
      mes: resumirAtrasos("2027-01-04", [{ situacao: "atraso", minutos: 10 }, { situacao: "atraso", minutos: 15 }, { situacao: "no_horario", minutos: 0 }]),
      proximo: { tipo: "saida_almoco", previsto: 720 },
    });
    expect(texto).toContain("Ponto batido: Chegada às 9h10. 10 min de atraso.");
    expect(texto).toContain("Atrasos em janeiro: 2 (25 min no total).");
    expect(texto).toContain("Próximo: saída pro almoço às 12h.");
  });
});

describe("checklist", () => {
  it("terça tem banheiro, os outros dias não", () => {
    expect(itensDoDia(2).map((i) => i.id)).toContain("banheiro");
    expect(itensDoDia(1).map((i) => i.id)).not.toContain("banheiro");
  });
  it("texto do checklist marca o ponto já batido", () => {
    const t = montarTextoChecklist({ nome: "julya vieira", data: "2027-01-05", diaSemana: 2, itens: itensDoDia(2), estado: {}, horaEntrada: 545 });
    expect(t).toContain("Bom dia, Julya! Checklist de hoje (terça, 05/01)");
    expect(t).toContain("Bater o ponto assim que chegar ✅ (9h05)");
    expect(t).toContain("Limpar o banheiro");
  });
  it("lê a resposta sem IA", () => {
    const itens = itensDoDia(1);
    expect(lerRespostaSimples("limpeza feita, stories postados, tudo ok já", itens)).toMatchObject({ limpeza: true, video_amanha: true, story_dia: true });
    expect(lerRespostaSimples("fiz a limpeza e postei o story do dia, os stories de aparelho vou fazer depois", itens)).toEqual({ limpeza: true, story_dia: true, stories_aparelhos: false });
    expect(lerRespostaSimples("vídeo de amanhã ainda não", itens)).toEqual({ video_amanha: false });
    expect(lerRespostaSimples("bom dia", itens)).toEqual({});
  });
  it("responder clientes é lembrete, não pendência", () => {
    const itens = itensDoDia(1);
    const faltam = pendentes(itens, { ponto: true, limpeza: true, video_amanha: true, story_dia: true, stories_aparelhos: true });
    expect(faltam).toEqual([]);
    expect(montarConfirmacaoChecklist(itens, { ponto: true, limpeza: true })).toContain("Falta: vídeo de amanhã, story do dia, stories de aparelho.");
  });
  it("JSON da IA: ignora item desconhecido e o ponto", () => {
    expect(interpretarJsonLeitura('```json\n{"itens":{"limpeza":true,"xx":true,"ponto":true,"video_amanha":false}}\n```', itensDoDia(1))).toEqual({ limpeza: true, video_amanha: false });
    expect(interpretarJsonLeitura("não é json", itensDoDia(1))).toBeNull();
  });
});

describe("telefone", () => {
  it("casa com e sem o 9 e com 55", () => {
    expect(mesmoTelefone("553488915600", "34988915600")).toBe(true);
    expect(mesmoTelefone("5534988915600", "(34) 98891-5600")).toBe(true);
    expect(mesmoTelefone("5534933001898", "34988915600")).toBe(false);
  });
});
