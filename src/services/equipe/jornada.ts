/**
 * Ponto e checklist da equipe (pedido do dono, 02/01/2027). Parte pura:
 * horários, atraso, textos das mensagens e leitura da resposta do
 * checklist. Sem banco, sem WhatsApp — isso fica em ponto.service.ts e
 * rotina-equipe.service.ts.
 *
 * Regras combinadas com o Nhew:
 * - A Julya bate o ponto pelo celular: chegada, saída pro almoço, volta do
 *   almoço e saída. A cada batida ela recebe no WhatsApp a hora e o atraso.
 * - Horário dela: seg, ter, qui e sex 9h–12h e 13h–18h; sábado 9h–13h;
 *   quarta ela não trabalha; domingo e feriado a loja fecha.
 * - Checklist às 10h30 nos dias dela; terça tem também limpar o banheiro.
 * - O Nhew só recebe aviso quando precisa dele.
 */

export type TipoPonto = "entrada" | "saida_almoco" | "volta_almoco" | "saida";

export const ORDEM_PONTO: TipoPonto[] = ["entrada", "saida_almoco", "volta_almoco", "saida"];

export const ROTULO_PONTO: Record<TipoPonto, string> = {
  entrada: "Chegada",
  saida_almoco: "Saída pro almoço",
  volta_almoco: "Volta do almoço",
  saida: "Saída",
};

/** Turno de um dia, em minutos desde 0h. Sem almoço (sábado): só entrada e saída. */
export interface TurnoDia {
  entrada: number;
  saidaAlmoco: number | null;
  voltaAlmoco: number | null;
  saida: number;
}

/** 0 = domingo … 6 = sábado. null = não trabalha. */
export type Escala = Record<number, TurnoDia | null>;

const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000; // sem horário de verão desde 2019

/** Tolerância antes de contar atraso (CLT, art. 58 §1º: até 5 min por batida). */
export const TOLERANCIA_PADRAO_MIN = 5;

/** Hora do checklist: 10h30. */
export const HORA_CHECKLIST_MIN = 10 * 60 + 30;
/** Sem resposta do checklist até 12h → avisa o dono. */
export const PRAZO_RESPOSTA_CHECKLIST_MIN = 12 * 60;
/** Sem ponto de chegada 30 min depois do horário → avisa o dono. */
export const PRAZO_SEM_CHEGADA_MIN = 30;
/** Fechamento do dia: 30 min antes da saída, se ainda faltar item, avisa o dono. */
export const ANTECEDENCIA_FECHAMENTO_MIN = 30;

export function hm(texto: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto.trim());
  if (!m) throw new Error(`Horário inválido: ${texto}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function paraHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** "9h", "9h10", "13h05". */
export function formatarHora(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** Horário da Julya, combinado em 02/01/2027. */
export const ESCALA_PADRAO: Escala = {
  0: null,
  1: { entrada: hm("09:00"), saidaAlmoco: hm("12:00"), voltaAlmoco: hm("13:00"), saida: hm("18:00") },
  2: { entrada: hm("09:00"), saidaAlmoco: hm("12:00"), voltaAlmoco: hm("13:00"), saida: hm("18:00") },
  3: null,
  4: { entrada: hm("09:00"), saidaAlmoco: hm("12:00"), voltaAlmoco: hm("13:00"), saida: hm("18:00") },
  5: { entrada: hm("09:00"), saidaAlmoco: hm("12:00"), voltaAlmoco: hm("13:00"), saida: hm("18:00") },
  6: { entrada: hm("09:00"), saidaAlmoco: null, voltaAlmoco: null, saida: hm("13:00") },
};

/** Formato guardado no banco (equipe_jornada.escala): {"1": {"entrada": "09:00", ...}, "3": null}. */
export type EscalaJson = Record<string, { entrada: string; saida_almoco?: string | null; volta_almoco?: string | null; saida: string } | null>;

export function escalaParaJson(escala: Escala): EscalaJson {
  const out: EscalaJson = {};
  for (let d = 0; d <= 6; d++) {
    const t = escala[d];
    out[String(d)] = t
      ? { entrada: paraHHMM(t.entrada), saida_almoco: t.saidaAlmoco == null ? null : paraHHMM(t.saidaAlmoco), volta_almoco: t.voltaAlmoco == null ? null : paraHHMM(t.voltaAlmoco), saida: paraHHMM(t.saida) }
      : null;
  }
  return out;
}

export function lerEscala(json: unknown): Escala {
  if (!json || typeof json !== "object") return ESCALA_PADRAO;
  const bruto = json as EscalaJson;
  const out: Escala = {};
  for (let d = 0; d <= 6; d++) {
    const t = bruto[String(d)];
    out[d] = t
      ? { entrada: hm(t.entrada), saidaAlmoco: t.saida_almoco ? hm(t.saida_almoco) : null, voltaAlmoco: t.volta_almoco ? hm(t.volta_almoco) : null, saida: hm(t.saida) }
      : null;
  }
  return out;
}

export interface MomentoBR {
  /** YYYY-MM-DD no horário de Brasília. */
  data: string;
  diaSemana: number;
  /** Minutos desde 0h em Brasília. */
  minutos: number;
}

export function momentoBR(agora: Date): MomentoBR {
  const l = new Date(agora.getTime() + FUSO_BRASILIA_MS);
  return {
    data: l.toISOString().slice(0, 10),
    diaSemana: l.getUTCDay(),
    minutos: l.getUTCHours() * 60 + l.getUTCMinutes(),
  };
}

export function tiposDoTurno(turno: TurnoDia | null): TipoPonto[] {
  if (!turno) return ["entrada", "saida"];
  return turno.saidaAlmoco != null && turno.voltaAlmoco != null ? ORDEM_PONTO : ["entrada", "saida"];
}

/** Próxima batida do dia, na ordem. null = o dia já foi todo batido. */
export function proximoTipo(turno: TurnoDia | null, batidos: TipoPonto[]): TipoPonto | null {
  return tiposDoTurno(turno).find((t) => !batidos.includes(t)) ?? null;
}

export function horarioPrevisto(turno: TurnoDia | null, tipo: TipoPonto): number | null {
  if (!turno) return null;
  switch (tipo) {
    case "entrada": return turno.entrada;
    case "saida_almoco": return turno.saidaAlmoco;
    case "volta_almoco": return turno.voltaAlmoco;
    case "saida": return turno.saida;
  }
}

export type Situacao = "no_horario" | "atraso" | "saiu_antes" | "folga";

export interface ResultadoBatida {
  situacao: Situacao;
  /** Atraso (chegada/volta) ou quanto saiu antes (saídas), já descontada nada: minutos reais. 0 no horário. */
  minutos: number;
  previsto: number | null;
}

/**
 * Chegada e volta do almoço depois do horário = atraso. Saída pro almoço e
 * saída antes do horário = saiu antes. Até a tolerância conta como no horário.
 */
export function avaliarBatida(turno: TurnoDia | null, tipo: TipoPonto, real: number, tolerancia = TOLERANCIA_PADRAO_MIN): ResultadoBatida {
  const previsto = horarioPrevisto(turno, tipo);
  if (previsto == null) return { situacao: "folga", minutos: 0, previsto: null };
  const entradaDoTipo = tipo === "entrada" || tipo === "volta_almoco";
  const diff = entradaDoTipo ? real - previsto : previsto - real;
  if (diff > tolerancia) return { situacao: entradaDoTipo ? "atraso" : "saiu_antes", minutos: diff, previsto };
  return { situacao: "no_horario", minutos: 0, previsto };
}

export interface ResumoMes {
  nomeMes: string;
  atrasos: number;
  minutosAtraso: number;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function nomeMes(data: string): string {
  return MESES[Number(data.slice(5, 7)) - 1] ?? "";
}

export function resumirAtrasos(data: string, registros: { situacao: string | null; minutos: number | null }[]): ResumoMes {
  const atrasos = registros.filter((r) => r.situacao === "atraso");
  return { nomeMes: nomeMes(data), atrasos: atrasos.length, minutosAtraso: atrasos.reduce((s, r) => s + (r.minutos ?? 0), 0) };
}

function duracao(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** Mensagem pra funcionária a cada batida. */
export function montarAvisoPonto(input: { tipo: TipoPonto; hora: number; resultado: ResultadoBatida; mes: ResumoMes; proximo: { tipo: TipoPonto; previsto: number | null } | null }): string {
  const { tipo, hora, resultado, mes } = input;
  const linhas: string[] = [];
  let cabeca = `⏰ Ponto batido: ${ROTULO_PONTO[tipo]} às ${formatarHora(hora)}.`;
  if (resultado.situacao === "atraso") cabeca += ` ${duracao(resultado.minutos)} de atraso.`;
  else if (resultado.situacao === "saiu_antes") cabeca += ` ${duracao(resultado.minutos)} antes do horário (${formatarHora(resultado.previsto!)}).`;
  else if (resultado.situacao === "folga") cabeca += " Hoje não é dia de trabalho seu, ficou registrado mesmo assim.";
  else cabeca += " No horário ✅";
  linhas.push(cabeca);

  if (mes.atrasos > 0) {
    linhas.push(`Atrasos em ${mes.nomeMes}: ${mes.atrasos} (${duracao(mes.minutosAtraso)} no total).`);
  } else if (resultado.situacao !== "folga") {
    linhas.push(`Nenhum atraso em ${mes.nomeMes} até agora.`);
  }

  if (input.proximo?.previsto != null) {
    linhas.push(`Próximo: ${ROTULO_PONTO[input.proximo.tipo].toLowerCase()} às ${formatarHora(input.proximo.previsto)}.`);
  }
  return linhas.join("\n\n");
}

// ---------------------------------------------------------------- checklist

export type ItemChecklistId = "ponto" | "limpeza" | "banheiro" | "video_amanha" | "story_dia" | "stories_aparelhos" | "clientes";

export interface ItemChecklist {
  id: ItemChecklistId;
  texto: string;
  /** Nome curto pras respostas e pro aviso ao dono. */
  curto: string;
  /** Lembrete do dia todo (responder clientes): vai no checklist, mas não conta como pendência. */
  lembrete?: boolean;
}

const ITENS_BASE: ItemChecklist[] = [
  { id: "ponto", texto: "Bater o ponto assim que chegar", curto: "ponto" },
  { id: "limpeza", texto: "Limpar a loja e deixar tudo organizado", curto: "limpeza da loja" },
  { id: "video_amanha", texto: "Deixar pronto o vídeo pra postar amanhã", curto: "vídeo de amanhã" },
  { id: "story_dia", texto: "Postar o story do dia", curto: "story do dia" },
  { id: "stories_aparelhos", texto: "Postar uns 4 stories de aparelho", curto: "stories de aparelho" },
  { id: "clientes", texto: "Responder os clientes na hora, sem deixar ninguém esperando (o dia todo)", curto: "clientes em dia", lembrete: true },
];

const BANHEIRO: ItemChecklist = { id: "banheiro", texto: "Limpar o banheiro (toda terça)", curto: "banheiro" };

/** Itens do dia. Terça tem o banheiro, logo depois da limpeza. */
export function itensDoDia(diaSemana: number): ItemChecklist[] {
  if (diaSemana !== 2) return ITENS_BASE;
  const i = ITENS_BASE.findIndex((x) => x.id === "limpeza");
  return [...ITENS_BASE.slice(0, i + 1), BANHEIRO, ...ITENS_BASE.slice(i + 1)];
}

/** true = feito, false = ela disse que não fez / falta. Item ausente = ainda não disse. */
export type EstadoChecklist = Partial<Record<ItemChecklistId, boolean>>;

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function primeiroNome(nome: string | null | undefined): string {
  const n = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : "";
}

export function montarTextoChecklist(input: { nome: string | null; data: string; diaSemana: number; itens: ItemChecklist[]; estado: EstadoChecklist; horaEntrada: number | null }): string {
  const nome = primeiroNome(input.nome);
  const dataCurta = `${input.data.slice(8, 10)}/${input.data.slice(5, 7)}`;
  const linhas = input.itens.map((item, i) => {
    let l = `${i + 1}. ${item.texto}`;
    if (item.id === "ponto") l += input.horaEntrada != null ? ` ✅ (${formatarHora(input.horaEntrada)})` : " ⚠️ (ainda não bateu)";
    else if (input.estado[item.id] === true) l += " ✅";
    return l;
  });
  return [
    `📋 Bom dia${nome ? `, ${nome}` : ""}! Checklist de hoje (${DIAS[input.diaSemana]}, ${dataCurta}):`,
    linhas.join("\n"),
    "Me responde aqui o que já fez e o que falta, por texto. Pode ser tudo numa mensagem, tipo: \"limpeza feita, stories postados, vídeo de amanhã pronto\".",
  ].join("\n\n");
}

/** Itens que ela ainda precisa dizer que fez (o ponto vem do sistema). */
export function pendentes(itens: ItemChecklist[], estado: EstadoChecklist): ItemChecklist[] {
  return itens.filter((i) => !i.lembrete && estado[i.id] !== true);
}

export function montarConfirmacaoChecklist(itens: ItemChecklist[], estado: EstadoChecklist): string {
  const feitos = itens.filter((i) => !i.lembrete && i.id !== "ponto" && estado[i.id] === true);
  const faltam = pendentes(itens, estado);
  if (faltam.length === 0) return "✅ Anotado, checklist de hoje completo. Valeu!";
  const partes = ["✅ Anotado."];
  if (feitos.length) partes.push(`Feito: ${feitos.map((i) => i.curto).join(", ")}.`);
  partes.push(`Falta: ${faltam.map((i) => i.curto).join(", ")}. Me avisa aqui quando fizer.`);
  return partes.join("\n");
}

export function montarAvisoDonoSemResposta(nome: string | null, data: string): string {
  return `📋 ${primeiroNome(nome) || "A funcionária"} não respondeu o checklist de hoje (${data.slice(8, 10)}/${data.slice(5, 7)}) até ${formatarHora(PRAZO_RESPOSTA_CHECKLIST_MIN)}.`;
}

export function montarAvisoDonoPendencias(nome: string | null, data: string, faltam: ItemChecklist[]): string {
  return `📋 Checklist de ${primeiroNome(nome) || "hoje"} (${data.slice(8, 10)}/${data.slice(5, 7)}): faltou ${faltam.map((i) => i.curto).join(", ")}.`;
}

export function montarAvisoDonoSemChegada(nome: string | null, previsto: number): string {
  return `⏰ ${primeiroNome(nome) || "A funcionária"} ainda não bateu o ponto de chegada (era ${formatarHora(previsto)}). Hoje é dia de trabalho dela.`;
}

// ------------------------------------------------- leitura da resposta

function normalizar(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[*_~]/g, " ");
}

const PALAVRAS: Record<Exclude<ItemChecklistId, "ponto">, RegExp> = {
  limpeza: /\b(limp\w*|organiz\w*|faxina|varr\w*)\b/,
  banheiro: /\bbanheiro\b/,
  video_amanha: /\b(video|videos|reels?)\b/,
  story_dia: /\bstor(y|ies|is)\s+do\s+dia\b/,
  stories_aparelhos: /\bstor(y|ies|is)\b.*\b(aparelho|aparelhos|celular|celulares|iphone|iphones)\b|\b(aparelho|aparelhos|iphones?)\b.*\bstor(y|ies|is)\b|\b\d\s+stor(y|ies|is)\b/,
  clientes: /\b(client\w*|atendiment\w*|respond\w*)\b/,
};

const NEGACAO = /\b(nao|falta|faltou|ainda|depois|pendente|amanha vou|vou fazer|sem)\b/;

/**
 * Leitura simples, sem IA: usada se a IA falhar. Quebra a resposta em
 * pedaços ("limpeza feita, vídeo ainda não") e marca cada item citado como
 * feito ou não. "Tudo ok/tudo feito/tudo certo" marca tudo.
 */
export function lerRespostaSimples(texto: string, itens: ItemChecklist[]): EstadoChecklist {
  const t = normalizar(texto);
  const out: EstadoChecklist = {};
  const ids = itens.map((i) => i.id).filter((id) => id !== "ponto") as Exclude<ItemChecklistId, "ponto">[];
  if (/\btudo\s+(ok|feito|certo|pronto|em dia|postado)\b|\bfiz tudo\b|\bta tudo ok\b/.test(t) && !NEGACAO.test(t.replace(/\bnao falta nada\b/, ""))) {
    for (const id of ids) out[id] = true;
    return out;
  }
  const pedacos = t.split(/[,;.\n]|\be\b|\bmas\b/).map((p) => p.trim()).filter(Boolean);
  for (const p of pedacos) {
    for (const id of ids) {
      if (id === "stories_aparelhos" && PALAVRAS.story_dia.test(p) && !PALAVRAS.stories_aparelhos.test(p.replace(PALAVRAS.story_dia, ""))) continue;
      if (id === "story_dia" && !PALAVRAS.story_dia.test(p)) continue;
      if (id === "limpeza" && PALAVRAS.banheiro.test(p) && !/\bloja\b/.test(p)) continue;
      if (PALAVRAS[id].test(p)) out[id] = !NEGACAO.test(p);
    }
  }
  // "stories postados" sem dizer qual: vale pros dois tipos.
  if (/\bstor(y|ies|is)\b/.test(t) && out.story_dia === undefined && out.stories_aparelhos === undefined) {
    const p = pedacos.find((x) => /\bstor(y|ies|is)\b/.test(x)) ?? t;
    const feito = !NEGACAO.test(p);
    if (ids.includes("story_dia")) out.story_dia = feito;
    if (ids.includes("stories_aparelhos")) out.stories_aparelhos = feito;
  }
  return out;
}

/** Prompt pra IA ler a resposta. Resposta esperada: {"itens": {"limpeza": true, "video_amanha": false}}. */
export function montarPromptLeitura(texto: string, itens: ItemChecklist[], estadoAtual: EstadoChecklist): { sistema: string; prompt: string } {
  const lista = itens.filter((i) => i.id !== "ponto").map((i) => `- ${i.id}: ${i.texto}`).join("\n");
  return {
    sistema:
      "Você lê a resposta de uma funcionária de loja ao checklist do dia. Devolva só JSON no formato {\"itens\": {\"<id>\": true|false}}. " +
      "true = ela disse que fez. false = ela disse que não fez, que falta ou que vai fazer depois. Item que ela não citou fica de fora. " +
      "\"Tudo ok\" ou \"fiz tudo\" = todos true. \"Stories postados\" sem dizer qual = story_dia e stories_aparelhos true. Não invente.",
    prompt: `Itens do checklist:\n${lista}\n\nO que já estava marcado como feito: ${JSON.stringify(estadoAtual)}\n\nResposta dela:\n"""${texto.slice(0, 1500)}"""`,
  };
}

export function interpretarJsonLeitura(bruto: string, itens: ItemChecklist[]): EstadoChecklist | null {
  try {
    const json = JSON.parse(bruto.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { itens?: Record<string, unknown> };
    if (!json.itens || typeof json.itens !== "object") return null;
    const validos = new Set(itens.map((i) => i.id));
    const out: EstadoChecklist = {};
    for (const [k, v] of Object.entries(json.itens)) {
      if (validos.has(k as ItemChecklistId) && k !== "ponto" && typeof v === "boolean") out[k as ItemChecklistId] = v;
    }
    return out;
  } catch {
    return null;
  }
}

/** Junta o que ela disse agora com o que já tinha: "feito" não volta pra "não feito" sem ela dizer. */
export function juntarEstado(atual: EstadoChecklist, novo: EstadoChecklist): EstadoChecklist {
  return { ...atual, ...novo };
}

// ---------------------------------------------------------- telefone

function soDigitos(t: string | null | undefined): string {
  return (t ?? "").replace(/\D/g, "");
}

/**
 * Mesmo número? Compara DDD + 8 últimos dígitos, porque o WhatsApp às vezes
 * manda o celular sem o 9 da frente (553488915600 × 5534988915600).
 */
export function mesmoTelefone(a: string | null | undefined, b: string | null | undefined): boolean {
  const chave = (t: string) => {
    let d = soDigitos(t);
    if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
    if (d.length < 10) return null;
    return `${d.slice(0, 2)}${d.slice(-8)}`;
  };
  const ka = chave(a ?? "");
  const kb = chave(b ?? "");
  return !!ka && ka === kb;
}
