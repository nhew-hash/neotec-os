import { describe, expect, it } from "vitest";
import { destinatariosAviso, interpretarDecisaoEquipe, interpretarRespostaLivre, montarConfirmacaoRespostaCliente, montarPromptRespostaLivre, lojaAberta, montarAvisoVisita, montarConfirmacaoDecisao, montarPerguntaQuemContinua, montarTextoAviso } from "../atendimento-aviso-equipe";

const brt = (dia: number, hora: number, min = 0) => new Date(Date.UTC(2026, 11, dia, hora + 3, min));
const numeros = { dono: "34933001898", equipeHorario: "(34) 98891-5600" };

describe("aviso pra equipe quando a IA passa o caso", () => {
  it("horário da Julya: seg a sex 9h-19h, sábado até 14h, domingo fechado", () => {
    expect(lojaAberta(brt(28, 10))).toBe(true); // segunda
    expect(lojaAberta(brt(28, 19, 5))).toBe(false);
    expect(lojaAberta(brt(26, 13, 59))).toBe(true); // sábado
    expect(lojaAberta(brt(26, 14, 0))).toBe(false);
    expect(lojaAberta(brt(27, 11))).toBe(false); // domingo
  });

  it("no horário vai pra Julya e pro Nhew; fora, só pro Nhew", () => {
    expect(destinatariosAviso(brt(28, 10), numeros)).toEqual(["34988915600", "34933001898"]);
    expect(destinatariosAviso(brt(28, 22), numeros)).toEqual(["34933001898"]);
    expect(destinatariosAviso(brt(27, 11), numeros)).toEqual(["34933001898"]);
  });

  it("sem número da Julya cadastrado, avisa só o Nhew; sem nenhum, ninguém", () => {
    expect(destinatariosAviso(brt(28, 10), { dono: "34933001898", equipeHorario: null })).toEqual(["34933001898"]);
    expect(destinatariosAviso(brt(28, 10), { dono: "", equipeHorario: "" })).toEqual([]);
  });

  it("texto do aviso: cliente, motivo, o que a IA disse e o link da conversa", () => {
    const t = montarTextoAviso({ nomeCliente: "Bia", telefoneCliente: "5534999998888", motivo: "Quer valor de troca do 11", mensagemDaIA: "Vou ver com a equipe e já te retorno.", conversaId: "abc" });
    expect(t).toContain("A IA precisa de você: Bia (final 8888)");
    expect(t).toContain("*1 8888* pra IA continuar o atendimento");
    expect(t).toContain("*2 8888* pra você assumir");
    expect(t).toContain("Motivo: Quer valor de troca do 11");
    expect(t).toContain('A IA já respondeu: "Vou ver com a equipe e já te retorno."');
    expect(t).toContain("https://neotecbrasil.com/comunicacao/abc");
    const semResposta = montarTextoAviso({ nomeCliente: null, telefoneCliente: "5534999998888", motivo: null, mensagemDaIA: null, conversaId: "x" });
    expect(semResposta).toContain("ficou pra vocês");
  });
  it("pergunta quem continua, aviso de visita e confirmação", () => {
    const p = montarPerguntaQuemContinua({ nomeCliente: "Bia", telefoneCliente: "556296786917", conversaId: "c1" });
    expect(p).toContain("Alguém da loja respondeu Bia (final 6917).");
    expect(p).toContain("*2 6917* pra você continuar");
    expect(montarAvisoVisita({ nomeCliente: "Bia", telefoneCliente: "556296786917", visita: "segunda às 10h", resumo: "Quer o iPhone 13 no boleto.", conversaId: "c1" }))
      .toContain("📅 Bia (final 6917) marcou visita: segunda às 10h.");
    expect(montarConfirmacaoDecisao("ia", "Bia", "556296786917")).toBe("Beleza, sigo com Bia (final 6917).");
  });

  it("entende a resposta da Julya/Nhew", () => {
    expect(interpretarDecisaoEquipe("1 6917")).toEqual({ escolha: "ia", final: "6917" });
    expect(interpretarDecisaoEquipe("*2* 6917")).toEqual({ escolha: "equipe", final: "6917" });
    expect(interpretarDecisaoEquipe("2-6917")).toEqual({ escolha: "equipe", final: "6917" });
    expect(interpretarDecisaoEquipe("1")).toEqual({ escolha: "ia", final: null });
    expect(interpretarDecisaoEquipe("pode continuar")).toEqual({ escolha: "ia", final: null });
    expect(interpretarDecisaoEquipe("eu continuo 6917")).toEqual({ escolha: "equipe", final: "6917" });
    expect(interpretarDecisaoEquipe("deixa comigo")).toEqual({ escolha: "equipe", final: null });
    expect(interpretarDecisaoEquipe("12 de janeiro chega o aparelho")).toBeNull();
    expect(interpretarDecisaoEquipe("o cliente quer 1 iphone 13 pro max azul")).toBeNull();
    expect(interpretarDecisaoEquipe("")).toBeNull();
    expect(interpretarDecisaoEquipe("eu vou almoçar")).toBeNull();
    expect(interpretarDecisaoEquipe("pode ser amanhã?")).toBeNull();
  });
  it("resposta livre da equipe: lê o JSON da IA com segurança", () => {
    const prompt = montarPromptRespostaLivre("leva uns 20 minutos", [{ final: "6917", nome: "Bia", motivo: "Confirmar quanto tempo leva a simulação." }]);
    expect(prompt).toContain("final 6917 (Bia): Confirmar quanto tempo leva a simulação.");
    expect(prompt).toContain('"leva uns 20 minutos"');
    expect(interpretarRespostaLivre('{"final":"6917","acao":"resposta_pro_cliente","mensagem_cliente":"A simulação leva uns 20 minutinhos."}'))
      .toEqual({ final: "6917", acao: "resposta_pro_cliente", mensagemCliente: "A simulação leva uns 20 minutinhos." });
    expect(interpretarRespostaLivre('{"final":null,"acao":"ia_continua","mensagem_cliente":"x"}')).toEqual({ final: null, acao: "ia_continua", mensagemCliente: null });
    expect(interpretarRespostaLivre('{"acao":"resposta_pro_cliente","mensagem_cliente":""}').acao).toBe("nada");
    expect(interpretarRespostaLivre('{"acao":"apagar_tudo"}').acao).toBe("nada");
    expect(interpretarRespostaLivre("não é json").acao).toBe("nada");
    expect(montarConfirmacaoRespostaCliente("Bia", "556296786917", "Leva uns 20 minutinhos.")).toContain('Mandei pra Bia (final 6917):');
  });
});
