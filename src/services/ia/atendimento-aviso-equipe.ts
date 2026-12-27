/**
 * Aviso por WhatsApp quando a IA do atendimento passa um caso pra equipe
 * (regra do dono, 26/12): no horário da loja vai pra Julya e pro Nhew; fora
 * do horário, só pro Nhew. Parte pura (quem recebe e o texto) — o envio fica
 * no agendador.
 */

const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000;

/** Horário em que a Julya trabalha: seg a sex 9h–19h, sábado 9h–14h, domingo fechado. */
export function lojaAberta(agora: Date): boolean {
  const local = new Date(agora.getTime() + FUSO_BRASILIA_MS);
  const dia = local.getUTCDay();
  const h = local.getUTCHours();
  if (dia === 0) return false;
  const fim = dia === 6 ? 14 : 19;
  return h >= 9 && h < fim;
}

function soDigitos(t: string | null | undefined): string {
  return (t ?? "").replace(/\D/g, "");
}

export interface NumerosAviso {
  /** Nhew: recebe sempre (configuracoes_ia.numero_vendedor_perguntas). */
  dono: string | null | undefined;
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
