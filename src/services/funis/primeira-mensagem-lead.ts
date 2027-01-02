/**
 * Quem preenche o formulário do plano mensal (/iphone-boleto) recebe na hora
 * uma mensagem da Aline no WhatsApp, com o modelo e o caução que escolheu.
 * Regra do dono (02/01/2027): "se a pessoa preencher, a IA já pega e manda
 * mensagem, e fecha pelo WhatsApp". Daí em diante é a régua normal da IA
 * (responde quando a pessoa escrever, follow-up só em dia útil no horário,
 * para quando pedirem, fica quieta 30 min se a Julya entrar).
 *
 * Só manda pro número que a própria pessoa digitou no formulário, com o
 * consentimento marcado. Nunca manda de novo pro mesmo número em 12h, nem
 * pra quem pediu pra não ser contatado, nem com a IA desligada ou em teste.
 */
import { condicaoPlano, formatarReais, type ModeloPlano } from "@/config/boleto";

export const PREFIXO_PRIMEIRA_MENSAGEM_LEAD = "Recebi sua simulação do plano mensal";

export function primeiroNome(nome: string): string {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : "";
}

/** Texto da primeira mensagem (sem a assinatura "*Aline:*", que o envio põe). */
export function montarPrimeiraMensagemPlano(input: {
  nome: string;
  modelo: ModeloPlano | null;
  rotuloModelo: string;
  caucao: number;
  temUsado: boolean;
}): string {
  const nome = primeiroNome(input.nome);
  const oi = nome ? `Oi, ${nome}! Aqui é a Aline, da Neotec.` : "Oi! Aqui é a Aline, da Neotec.";
  const linhas: string[] = [oi];
  if (input.modelo) {
    linhas.push(`${PREFIXO_PRIMEIRA_MENSAGEM_LEAD} do ${input.modelo.rotulo}: ${condicaoPlano(input.modelo)} por mês, e no final ele pode ser seu.`);
    if (!input.temUsado && input.caucao >= input.modelo.caucao) linhas.push(`Com o caução de ${formatarReais(input.caucao)} que você informou, dá certinho pra ele.`);
    if (input.temUsado) linhas.push("Seu iPhone usado pode entrar no caução, e a gente avalia ele aqui na loja.");
  } else {
    linhas.push(`${PREFIXO_PRIMEIRA_MENSAGEM_LEAD}${input.rotuloModelo && input.rotuloModelo !== "—" ? ` (${input.rotuloModelo})` : ""}. Já vejo o valor certinho desse modelo pra você.`);
  }
  linhas.push("Todos os aparelhos do plano são seminovos, testados e revisados pela nossa assistência.");
  linhas.push("Qual dia fica melhor pra você vir na loja fechar?");
  // Parágrafos curtos, como a Aline escreve.
  return [linhas[0], linhas.slice(1, -2).join(" "), linhas[linhas.length - 2], linhas[linhas.length - 1]].filter(Boolean).join("\n\n");
}

export type MotivoNaoEnviar = "ia_desligada" | "modo_teste" | "nao_contatar" | "ia_pausada" | "ja_enviada" | "numero_interno" | null;

/** Decide se pode mandar. Puro, pra testar sem banco. */
export function podeMandarPrimeiraMensagem(input: {
  iaAtiva: boolean;
  modoTeste: boolean;
  naoContatar: boolean;
  iaPausada: boolean;
  numeroInterno: boolean;
  ultimaPrimeiraMensagemEm: Date | null;
  agora: Date;
}): MotivoNaoEnviar {
  if (!input.iaAtiva) return "ia_desligada";
  if (input.modoTeste) return "modo_teste";
  if (input.numeroInterno) return "numero_interno";
  if (input.naoContatar) return "nao_contatar";
  if (input.iaPausada) return "ia_pausada";
  if (input.ultimaPrimeiraMensagemEm && input.agora.getTime() - input.ultimaPrimeiraMensagemEm.getTime() < 12 * 3600_000) return "ja_enviada";
  return null;
}
