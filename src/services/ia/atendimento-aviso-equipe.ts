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

function formatarTelefone(t: string): string {
  const d = soDigitos(t).replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

export function montarTextoAviso(input: {
  nomeCliente: string | null;
  telefoneCliente: string;
  motivo: string | null;
  mensagemDaIA: string | null;
  conversaId: string;
}): string {
  const quem = input.nomeCliente?.trim() ? `${input.nomeCliente.trim()} — ${formatarTelefone(input.telefoneCliente)}` : formatarTelefone(input.telefoneCliente);
  const partes = [
    "🤖 A IA precisa de você num atendimento",
    `Cliente: ${quem}\nMotivo: ${input.motivo?.trim() || "ver a conversa"}`,
  ];
  if (input.mensagemDaIA?.trim()) {
    const curta = input.mensagemDaIA.trim().replace(/\s+/g, " ");
    partes.push(`A IA já respondeu: "${curta.length > 220 ? `${curta.slice(0, 217)}...` : curta}"`);
  } else {
    partes.push("A IA não respondeu o cliente, ficou pra vocês.");
  }
  partes.push(`Abrir a conversa: https://neotecbrasil.com/comunicacao/${input.conversaId}`);
  return partes.join("\n\n");
}
