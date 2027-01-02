import { diaDeFollowup } from "./feriados";
/**
 * Régua do atendimento automático do WhatsApp (regras do dono, 21/12):
 *
 * - A IA responde na hora (1 minuto, pra juntar mensagens em sequência) —
 *   regra do dono, 26/12: "não quero esperar a Júlia responder".
 * - Se a Julya (ou alguém da equipe) responder numa conversa que a IA
 *   estava atendendo, a IA pergunta no WhatsApp da equipe se continua ou se
 *   a equipe continua. "Equipe continua" tira a IA da conversa por 12h.
 *   Enquanto ninguém responde a pergunta, a IA volta se o cliente ficar 2
 *   minutos sem resposta (28/12; antes eram 6 e parecia travada).
 * - Só áudio ou foto também é respondido (a mídia vira texto antes, ver
 *   atendimento-midia.service), desde que tenha chegado há menos de 24h.
 * - Responde 24h por dia, todo dia (regra do dono, 26/12: "deixa a IA
 *   ligada 24h"): de noite também responde.
 * - Follow-up e a pergunta de encerrar só saem de dia (9h às 20h, sábado
 *   até as 14h), pra IA não chamar cliente parado de madrugada.
 * - Follow-up no máximo 3 dias: responde na hora, manda UM
 *   follow-up depois de 2h sem resposta do cliente, e depois de 1 dia sem
 *   resposta pergunta se quer encerrar o atendimento. Depois disso, nada.
 *
 * Função pura: recebe as mensagens e o "agora", devolve o que fazer. Toda a
 * parte de banco/IA/envio fica no agendador.
 */

export type TipoAcaoRegua = "responder" | "followup" | "encerrar";

export interface MensagemRegua {
  id: string;
  direcao: "entrada" | "saida";
  tipo: string;
  conteudo: string | null;
  criado_em: string;
  enviado_por_ia?: boolean | null;
  ia_tipo?: string | null;
}

export interface ConversaRegua {
  status: string;
  ia_pausada: boolean;
  nao_contatar?: boolean | null;
  /** Etapas que a IA já avaliou e decidiu não enviar (ex: cliente disse que volta depois do Natal). */
  ia_controle?: ControleIA | null;
}

export interface ControleIA {
  pulados?: string[];
  /** Equipe disse que continua o atendimento: IA fora da conversa até aqui. */
  equipe_ate?: string | null;
  /** Equipe disse que a IA continua: mensagens da equipe antes disso não seguram mais a IA. */
  ia_continua_desde?: string | null;
  /** Id da última mensagem da IA quando a pergunta "quem continua" foi feita (pergunta uma vez por vez que a equipe entra). */
  pergunta_equipe_apos?: string | null;
  /** Quando a IA perguntou pra equipe "quem continua" (ou passou o caso) e ainda espera a resposta 1/2. */
  pergunta_pendente_em?: string | null;
  /** O que a IA perguntou pra equipe (motivo do aviso), pra entender a resposta livre do Nhew/Julya. */
  pergunta_motivo?: string | null;
  /** Já avisou a equipe que o cliente marcou visita (texto do agendamento avisado). */
  visita_avisada?: string | null;
  /** Quando mandou o resumo de uma linha pra equipe que entrou na conversa (no máximo 1 a cada 12h). */
  resumo_equipe_em?: string | null;
}

export interface ConfigRegua {
  esperaMinutos: number;
  /** Espera quando a equipe está respondendo a conversa e ainda não disse se a IA continua. */
  esperaComEquipeMinutos: number;
  horaInicio: number;
  horaFim: number;
  /** Sábado a loja fecha mais cedo (regra do dono, 26/12: "sábado até 14"). */
  horaFimSabado: number;
  /** Responder cliente esperando a qualquer hora. O horário acima vale só pra follow-up e encerrar. */
  responder24h: boolean;
  followupHoras: number;
  encerrarHoras: number;
  /** 2º toque: no dia seguinte, pelo menos estas horas depois do 1º. */
  segundoToqueHoras: number;
  /** Último toque: pelo menos estas horas depois da última mensagem do cliente. */
  ultimoToqueHoras: number;
  janelaDias: number;
}

export const CONFIG_REGUA_PADRAO: ConfigRegua = {
  esperaMinutos: 1,
  // Regra do dono, 02/01/2027: a Julya respondeu, a IA fica quieta 30 min.
  esperaComEquipeMinutos: 30,
  horaInicio: 9,
  horaFim: 20,
  horaFimSabado: 14,
  responder24h: true,
  followupHoras: 2,
  encerrarHoras: 24,
  segundoToqueHoras: 12,
  ultimoToqueHoras: 60,
  // 3 dias de toques + folga pro fim de semana e feriado, quando não sai toque.
  janelaDias: 7,
};

export type DecisaoRegua =
  | { acao: "nada"; motivo: string }
  | { acao: TipoAcaoRegua; chave: string; ultimaEntradaId: string; pendentes: MensagemRegua[] };

/**
 * Mensagens automáticas que saem pelo próprio WhatsApp (saudação do
 * WhatsApp Business) e que o sistema grava como se fossem resposta da
 * equipe. Não contam como "alguém respondeu" — sem isso, todo cliente
 * novo parecia já atendido e a IA nunca entrava.
 */
const PADROES_MENSAGEM_AUTOMATICA = [/já já te respondo/i, /^oi! aqui é da neotec/i];

export function ehMensagemAutomatica(m: Pick<MensagemRegua, "direcao" | "conteudo" | "enviado_por_ia">): boolean {
  if (m.direcao !== "saida" || m.enviado_por_ia) return false;
  const texto = (m.conteudo ?? "").trim();
  return PADROES_MENSAGEM_AUTOMATICA.some((re) => re.test(texto));
}

const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000; // America/Sao_Paulo, sem horário de verão desde 2019

/** Hora (0-23) em Brasília. */
export function horaBrasilia(data: Date): number {
  return new Date(data.getTime() + FUSO_BRASILIA_MS).getUTCHours();
}

/** Momento em que a loja "abriu" hoje (horaInicio em Brasília), em UTC. */
function aberturaDoDia(agora: Date, horaInicio: number): Date {
  const local = new Date(agora.getTime() + FUSO_BRASILIA_MS);
  const abertura = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), horaInicio, 0, 0);
  return new Date(abertura - FUSO_BRASILIA_MS);
}

/** Dia (AAAA-MM-DD) no horário de Brasília. */
function diaLocal(ms: number): string {
  return new Date(ms + FUSO_BRASILIA_MS).toISOString().slice(0, 10);
}

export function dentroDoHorario(agora: Date, cfg: ConfigRegua = CONFIG_REGUA_PADRAO): boolean {
  const local = new Date(agora.getTime() + FUSO_BRASILIA_MS);
  const h = local.getUTCHours();
  const fim = local.getUTCDay() === 6 ? cfg.horaFimSabado : cfg.horaFim;
  return h >= cfg.horaInicio && h < fim;
}

export function decidirAcaoRegua(
  conversa: ConversaRegua,
  mensagensOrdenadas: MensagemRegua[],
  agora: Date,
  cfg: ConfigRegua = CONFIG_REGUA_PADRAO
): DecisaoRegua {
  if (conversa.status !== "aberta") return { acao: "nada", motivo: "conversa fechada" };
  if (conversa.nao_contatar) return { acao: "nada", motivo: "cliente pediu pra não ser contatado" };
  if (conversa.ia_pausada) return { acao: "nada", motivo: "IA pausada nesta conversa" };
  const noHorario = dentroDoHorario(agora, cfg);
  if (!cfg.responder24h && !noHorario) return { acao: "nada", motivo: "fora do horário" };

  const equipeAte = conversa.ia_controle?.equipe_ate ? new Date(conversa.ia_controle.equipe_ate).getTime() : 0;
  if (equipeAte > agora.getTime()) return { acao: "nada", motivo: "a equipe disse que continua este atendimento" };

  const mensagens = mensagensOrdenadas.filter((m) => !ehMensagemAutomatica(m));
  if (mensagens.length === 0) return { acao: "nada", motivo: "sem mensagens" };

  let idxUltimaEntrada = -1;
  for (let i = mensagens.length - 1; i >= 0; i--) {
    if (mensagens[i].direcao === "entrada") { idxUltimaEntrada = i; break; }
  }
  if (idxUltimaEntrada === -1) return { acao: "nada", motivo: "cliente nunca escreveu" };

  const ultimaEntrada = mensagens[idxUltimaEntrada];
  const tUltimaEntrada = new Date(ultimaEntrada.criado_em).getTime();
  const agoraMs = agora.getTime();
  if (agoraMs - tUltimaEntrada > cfg.janelaDias * 24 * 3600_000) {
    return { acao: "nada", motivo: `passou de ${cfg.janelaDias} dias desde a última mensagem do cliente` };
  }

  const pulados = new Set(conversa.ia_controle?.pulados ?? []);
  const depois = mensagens.slice(idxUltimaEntrada + 1);

  // 1) Cliente esperando: última mensagem é dele.
  if (depois.length === 0) {
    let idxInicioPendentes = idxUltimaEntrada;
    while (idxInicioPendentes > 0 && mensagens[idxInicioPendentes - 1].direcao === "entrada") idxInicioPendentes--;
    const pendentes = mensagens.slice(idxInicioPendentes, idxUltimaEntrada + 1);

    const chave = `${ultimaEntrada.id}:responder`;
    if (pulados.has(chave)) return { acao: "nada", motivo: "IA já avaliou e decidiu não responder" };

    const temTexto = pendentes.some((m) => m.tipo === "texto" && (m.conteudo ?? "").trim().length > 0);
    if (!temTexto) {
      const temMidia = pendentes.some((m) => m.tipo === "audio" || m.tipo === "imagem");
      if (!temMidia) return { acao: "nada", motivo: "só documento — fica pra equipe" };
      if (agoraMs - tUltimaEntrada > 24 * 3600_000) return { acao: "nada", motivo: "áudio/foto de mais de 1 dia — fica pra equipe" };
    }

    const espera = equipeAtiva(conversa, mensagens, agora) ? cfg.esperaComEquipeMinutos : cfg.esperaMinutos;
    const inicioContagem = cfg.responder24h
      ? tUltimaEntrada
      : Math.max(tUltimaEntrada, aberturaDoDia(agora, cfg.horaInicio).getTime());
    if (agoraMs - inicioContagem < espera * 60_000) {
      return { acao: "nada", motivo: `esperando ${espera} min antes de responder` };
    }
    return { acao: "responder", chave, ultimaEntradaId: ultimaEntrada.id, pendentes };
  }

  // 2) Cliente em silêncio depois da nossa última mensagem. Chamar cliente
  // parado só de dia.
  if (!noHorario) return { acao: "nada", motivo: "follow-up só no horário do dia" };
  if (!diaDeFollowup(agora)) return { acao: "nada", motivo: "sem follow-up no fim de semana e feriado" };
  const encerrou = depois.some((m) => m.ia_tipo === "encerrar");
  if (encerrou) return { acao: "nada", motivo: "já perguntou se quer encerrar" };

  // Rodadas de mensagens nossas depois da última do cliente (intervalo de
  // mais de 1h = rodada nova). A 1ª é a resposta; da 2ª em diante é
  // follow-up — mesmo que a Julya tenha feito na mão. Assim a IA não manda
  // um segundo follow-up em cima do follow-up da equipe.
  const inicioRodadas: MensagemRegua[] = [];
  for (let i = 0; i < depois.length; i++) {
    const anterior = depois[i - 1];
    if (!anterior || new Date(depois[i].criado_em).getTime() - new Date(anterior.criado_em).getTime() > 3600_000) inicioRodadas.push(depois[i]);
  }
  const followups = depois.filter((m) => m.ia_tipo === "followup" || inicioRodadas.indexOf(m) >= 1);

  const ultimaSaida = depois[depois.length - 1];
  const tUltimaSaida = new Date(ultimaSaida.criado_em).getTime();

  if (followups.length === 0) {
    const chave = `${ultimaEntrada.id}:followup`;
    if (pulados.has(chave)) {
      // Follow-up foi avaliado e pulado (ex: cliente disse que passa depois):
      // não pergunta se quer encerrar — a conversa ficou combinada.
      return { acao: "nada", motivo: "follow-up pulado pela IA" };
    }
    if (agoraMs - tUltimaSaida < cfg.followupHoras * 3600_000) return { acao: "nada", motivo: "aguardando 2h pro follow-up" };
    return { acao: "followup", chave, ultimaEntradaId: ultimaEntrada.id, pendentes: [] };
  }

  // Três toques (regra do dono, 02/01/2027): 1º ~2h depois; 2º na manhã do
  // dia seguinte, com preço ou opção; 3º uns 3 dias depois, com uma última
  // mensagem útil (no lugar do "quer encerrar?"), e para.
  if (followups.length === 1) {
    const chave2 = `${ultimaEntrada.id}:followup2`;
    if (pulados.has(chave2)) return { acao: "nada", motivo: "2º toque pulado pela IA" };
    const mesmoDia = diaLocal(agoraMs) === diaLocal(tUltimaSaida);
    if (mesmoDia || agoraMs - tUltimaSaida < cfg.segundoToqueHoras * 3600_000) return { acao: "nada", motivo: "2º toque só no dia seguinte" };
    return { acao: "followup", chave: chave2, ultimaEntradaId: ultimaEntrada.id, pendentes: [] };
  }

  const chave = `${ultimaEntrada.id}:encerrar`;
  if (pulados.has(chave)) return { acao: "nada", motivo: "último toque pulado pela IA" };
  if (agoraMs - tUltimaSaida < cfg.encerrarHoras * 3600_000 || agoraMs - tUltimaEntrada < cfg.ultimoToqueHoras * 3600_000) {
    return { acao: "nada", motivo: "aguardando uns 3 dias pro último toque" };
  }
  return { acao: "encerrar", chave, ultimaEntradaId: ultimaEntrada.id, pendentes: [] };
}

const DOZE_HORAS = 12 * 3600_000;

function ehDaEquipe(m: MensagemRegua): boolean {
  return m.direcao === "saida" && !m.enviado_por_ia && !ehMensagemAutomatica(m);
}

/**
 * A equipe mandou mensagem nesta conversa nas últimas 12h e ainda não disse
 * que a IA pode continuar? Então a IA espera um pouco mais (2 min) antes de entrar.
 */
export function equipeAtiva(conversa: ConversaRegua, mensagens: MensagemRegua[], agora: Date): boolean {
  const desde = Math.max(
    agora.getTime() - DOZE_HORAS,
    conversa.ia_controle?.ia_continua_desde ? new Date(conversa.ia_controle.ia_continua_desde).getTime() : 0
  );
  return mensagens.some((m) => ehDaEquipe(m) && new Date(m.criado_em).getTime() > desde);
}

/**
 * A Julya (ou alguém da equipe) respondeu numa conversa que a IA estava
 * atendendo? Devolve o id da última mensagem da IA, que marca essa "entrada"
 * da equipe (pra perguntar uma vez só). Null se não precisa perguntar.
 */
export function precisaPerguntarQuemContinua(conversa: ConversaRegua, mensagensOrdenadas: MensagemRegua[], agora: Date): string | null {
  if (conversa.status !== "aberta" || conversa.nao_contatar || conversa.ia_pausada) return null;
  const ctl = conversa.ia_controle ?? {};
  if (ctl.equipe_ate && new Date(ctl.equipe_ate).getTime() > agora.getTime()) return null;
  let idxIA = -1;
  for (let i = mensagensOrdenadas.length - 1; i >= 0; i--) {
    if (mensagensOrdenadas[i].direcao === "saida" && mensagensOrdenadas[i].enviado_por_ia) { idxIA = i; break; }
  }
  if (idxIA === -1) return null; // a IA não estava atendendo: a equipe já cuida desde o começo
  // A IA acabou de passar o caso (o aviso já veio com o 1/2): não pergunta de novo.
  if (ctl.pergunta_pendente_em && agora.getTime() - new Date(ctl.pergunta_pendente_em).getTime() < 2 * 3600_000) return null;
  const ultimaIA = mensagensOrdenadas[idxIA];
  if (ctl.pergunta_equipe_apos === ultimaIA.id) return null;
  const continuaDesde = ctl.ia_continua_desde ? new Date(ctl.ia_continua_desde).getTime() : 0;
  const equipeDepois = mensagensOrdenadas.slice(idxIA + 1).filter(ehDaEquipe).filter((m) => {
    const t = new Date(m.criado_em).getTime();
    return t > continuaDesde && agora.getTime() - t < 2 * 3600_000;
  });
  return equipeDepois.length > 0 ? ultimaIA.id : null;
}
