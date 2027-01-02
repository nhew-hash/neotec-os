/**
 * Aviso por WhatsApp quando a IA do atendimento passa um caso pra equipe
 * (regra do dono, 26/12): no horário da loja vai pra Julya e pro Nhew; fora
 * do horário, só pro Nhew. Parte pura (quem recebe e o texto) — o envio fica
 * no agendador.
 */

import { lojaAbertaAgora } from "./feriados";

/** Horário em que a Julya trabalha: seg a sex 9h–19h, sábado 9h–14h, domingo e feriado fechado. */
export function lojaAberta(agora: Date): boolean {
  return lojaAbertaAgora(agora);
}

function soDigitos(t: string | null | undefined): string {
  return (t ?? "").replace(/\D/g, "");
}

export interface NumerosAviso {
  /** Nhew: recebe sempre (configuracoes_ia.numero_vendedor_perguntas). */
  dono: string | null | undefined;
  /** Julya: recebe só o resumo quando entra numa conversa (configuracoes_ia.numero_resumo_equipe). */
  resumoEquipe?: string | null | undefined;
  /** Julya: recebe só no horário da loja (configuracoes_ia.numero_aviso_equipe_horario). */
  equipeHorario: string | null | undefined;
}

export function destinatariosAviso(agora: Date, numeros: NumerosAviso): string[] {
  const lista: string[] = [];
  const dono = soDigitos(numeros.dono);
  const equipe = soDigitos(numeros.equipeHorario);
  if (equipe.length >= 10 && lojaAberta(agora)) lista.push(equipe);
  if (dono.length >= 10 && !lista.includes(dono)) lista.push(dono);
  return lista;
}

/**
 * Resumo de uma linha quando a equipe entra numa conversa (regra do dono,
 * 02/01/2027): vai pra Julya e pro Nhew, só no horário da loja. Fora do
 * horário não vai nada.
 */
export function destinatariosResumo(agora: Date, numeros: NumerosAviso): string[] {
  if (!lojaAbertaAgora(agora)) return [];
  const lista: string[] = [];
  for (const n of [soDigitos(numeros.resumoEquipe), soDigitos(numeros.dono)]) {
    if (n.length >= 10 && !lista.includes(n)) lista.push(n);
  }
  return lista;
}

/** Últimos 4 dígitos do telefone do cliente — é o "código" que a equipe responde. */
export function finalTelefone(t: string): string {
  return soDigitos(t).slice(-4);
}

function quemE(nomeCliente: string | null, telefoneCliente: string): string {
  const nome = nomeCliente?.trim();
  return nome ? `${nome} (final ${finalTelefone(telefoneCliente)})` : `Cliente final ${finalTelefone(telefoneCliente)}`;
}

function linhasResposta(telefoneCliente: string, assumir: string): string {
  const f = finalTelefone(telefoneCliente);
  return `Responda:\n*1 ${f}* pra IA continuar o atendimento\n*2 ${f}* ${assumir}`;
}

const linkConversa = (id: string) => `Abrir a conversa: https://neotecbrasil.com/comunicacao/${id}`;

export function montarTextoAviso(input: {
  nomeCliente: string | null;
  telefoneCliente: string;
  motivo: string | null;
  mensagemDaIA: string | null;
  conversaId: string;
}): string {
  const partes = [
    `🤖 A IA precisa de você: ${quemE(input.nomeCliente, input.telefoneCliente)}`,
    `Motivo: ${input.motivo?.trim() || "ver a conversa"}`,
  ];
  if (input.mensagemDaIA?.trim()) {
    const curta = input.mensagemDaIA.trim().replace(/\s+/g, " ");
    partes.push(`A IA já respondeu: "${curta.length > 220 ? `${curta.slice(0, 217)}...` : curta}"`);
  } else {
    partes.push("A IA não respondeu o cliente, ficou pra vocês.");
  }
  partes.push(linhasResposta(input.telefoneCliente, "pra você assumir"));
  partes.push(linkConversa(input.conversaId));
  return partes.join("\n\n");
}

/** Alguém da loja respondeu uma conversa que a IA estava atendendo. */
export function montarPerguntaQuemContinua(input: { nomeCliente: string | null; telefoneCliente: string; conversaId: string }): string {
  return [
    `🤖 Alguém da loja respondeu ${quemE(input.nomeCliente, input.telefoneCliente)}.`,
    "Posso continuar o atendimento ou você continua?",
    linhasResposta(input.telefoneCliente, "pra você continuar"),
    linkConversa(input.conversaId),
  ].join("\n\n");
}

export const PREFIXO_FALHA_IA = "⚠️ A IA da Neotec parou de responder";

/** Aviso pro Nhew quando a IA falha (ex: crédito da OpenAI acabou). */
export function montarAvisoFalhaIA(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const semCredito = /credit|quota|billing|insufficient/i.test(msg);
  const causa = semCredito ? "Parece que acabou o crédito da OpenAI." : "O erro foi na chamada da IA.";
  return `${PREFIXO_FALHA_IA}.\n\n${causa} Os clientes estão esperando resposta até ela voltar. Te aviso de novo em 3 horas se continuar.`;
}

/** Resumo de uma linha pra quem da equipe entrou na conversa. */
export function montarResumoEquipe(input: { nomeCliente: string | null; telefoneCliente: string; resumo: string | null; conversaId: string }): string {
  const resumo = input.resumo?.trim().replace(/\s+/g, " ").slice(0, 220);
  const linha = resumo ? `📋 ${quemE(input.nomeCliente, input.telefoneCliente)}: ${resumo}` : `📋 Você entrou na conversa de ${quemE(input.nomeCliente, input.telefoneCliente)}.`;
  return [linha, "A Aline fica quieta 30 min enquanto você atende.", linkConversa(input.conversaId)].join("\n\n");
}

/** O cliente confirmou dia e hora pra vir na loja. */
export function montarAvisoVisita(input: { nomeCliente: string | null; telefoneCliente: string; visita: string; resumo: string | null; conversaId: string }): string {
  const partes = [`📅 ${quemE(input.nomeCliente, input.telefoneCliente)} marcou visita: ${input.visita.trim()}.`];
  if (input.resumo?.trim()) partes.push(`Resumo: ${input.resumo.trim()}`);
  partes.push(linkConversa(input.conversaId));
  return partes.join("\n\n");
}

export type EscolhaEquipe = "ia" | "equipe";

/**
 * Lê a resposta da Julya/Nhew: "1 6917", "2", "*1* 6917", "1-6917",
 * "ia continua", "pode continuar", "eu continuo", "deixa comigo".
 * Devolve null se não parece resposta à pergunta (aí a mensagem segue o caminho normal).
 */
export function interpretarDecisaoEquipe(texto: string | null | undefined): { escolha: EscolhaEquipe; final: string | null } | null {
  const t = (texto ?? "").trim().toLowerCase().replace(/[*_~]/g, "");
  if (!t || t.length > 60) return null;
  const num = t.match(/^([12])(?:\s*[-–:.]?\s*(\d{4}))?\s*[.!]?$/);
  if (num) return { escolha: num[1] === "1" ? "ia" : "equipe", final: num[2] ?? null };
  const palavras = t.match(/^(.+?)(?:\s*[-–:,]?\s*(\d{4}))?\s*[.!]?$/);
  if (!palavras) return null;
  const frase = palavras[1].trim();
  const final = palavras[2] ?? null;
  if (/^(ia|a ia|ia continua|a ia continua|pode|pode continuar|pode seguir|continua|continue|segue|pode ir)$/.test(frase)) return { escolha: "ia", final };
  if (/^(eu|eu mesmo|eu mesma|eu continuo|eu assumo|assumo|deixa comigo|comigo)$/.test(frase)) return { escolha: "equipe", final };
  return null;
}

export function montarConfirmacaoDecisao(escolha: EscolhaEquipe, nomeCliente: string | null, telefoneCliente: string): string {
  const quem = quemE(nomeCliente, telefoneCliente);
  return escolha === "ia"
    ? `Beleza, sigo com ${quem}.`
    : `Fechado, ${quem} fica com você. Fico fora dessa conversa pelas próximas 12 horas.`;
}

export interface PendenteParaLeitura {
  final: string;
  nome: string | null;
  motivo: string | null;
}

/** Prompt pra entender uma resposta livre da equipe ("leva uns 20 min", "pode seguir com a Bia", "deixa que eu falo"). */
export function montarPromptRespostaLivre(texto: string, pendentes: PendenteParaLeitura[]): string {
  const lista = pendentes
    .map((p) => `- final ${p.final}${p.nome ? ` (${p.nome})` : ""}: ${p.motivo?.trim() || "a IA passou o caso pra equipe"}`)
    .join("\n");
  return `Você é a IA de atendimento da Neotec. Você mandou avisos pro WhatsApp da equipe (Nhew, o dono, ou Julya) sobre estes atendimentos, que ainda esperam resposta:
${lista}

A pessoa da equipe respondeu: "${texto}"

Entenda a resposta e devolva APENAS um JSON:
{"final": "4 dígitos do atendimento a que ela se refere, ou null se não der pra saber", "acao": "ia_continua" | "equipe_assume" | "resposta_pro_cliente" | "nada", "mensagem_cliente": "texto pro cliente ou null"}

- "ia_continua": ela autorizou a IA seguir o atendimento (ex: "pode continuar", "segue", "pode", "1").
- "equipe_assume": ela vai atender pessoalmente (ex: "deixa comigo", "eu falo com ela", "2").
- "resposta_pro_cliente": ela trouxe a informação que a IA pediu (ex: "leva uns 20 minutos", "tem sim, chega quinta"). Escreva "mensagem_cliente" como a Neotec responderia no WhatsApp: curta, gentil, em parágrafos curtos separados por \\n\\n, sem dizer que perguntou pra equipe, usando só o que ela disse (não invente preço, prazo ou condição). Termine com uma pergunta fácil se fizer sentido.
- "nada": não é resposta a esses atendimentos (é outra conversa, uma dúvida, ou não dá pra entender).
Se só houver um atendimento na lista e a resposta claramente fala dele, use o final dele.`;
}

export interface LeituraRespostaLivre {
  final: string | null;
  acao: "ia_continua" | "equipe_assume" | "resposta_pro_cliente" | "nada";
  mensagemCliente: string | null;
}

export function interpretarRespostaLivre(textoIA: string): LeituraRespostaLivre {
  try {
    const p = JSON.parse(textoIA.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "")) as Record<string, unknown>;
    const acoes = ["ia_continua", "equipe_assume", "resposta_pro_cliente", "nada"] as const;
    const acao = acoes.includes(p.acao as (typeof acoes)[number]) ? (p.acao as LeituraRespostaLivre["acao"]) : "nada";
    const final = typeof p.final === "string" && /^\d{4}$/.test(p.final) ? p.final : null;
    const msg = typeof p.mensagem_cliente === "string" && p.mensagem_cliente.trim() ? p.mensagem_cliente.trim() : null;
    if (acao === "resposta_pro_cliente" && !msg) return { final, acao: "nada", mensagemCliente: null };
    return { final, acao, mensagemCliente: acao === "resposta_pro_cliente" ? msg : null };
  } catch {
    return { final: null, acao: "nada", mensagemCliente: null };
  }
}

export function montarConfirmacaoRespostaCliente(nomeCliente: string | null, telefoneCliente: string, mensagem: string): string {
  return `Mandei pra ${quemE(nomeCliente, telefoneCliente)}:\n\n"${mensagem}"\n\nSigo o atendimento daqui.`;
}
