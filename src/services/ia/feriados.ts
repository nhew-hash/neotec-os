/**
 * Feriados e horário da loja (regra do dono, 02/01/2027): em 01/01 a IA disse
 * que a loja estava aberta sem saber. Aqui o sistema sabe, por conta própria,
 * se a loja abre em cada dia, e a IA só repete isso.
 *
 * Fontes: feriados nacionais (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023)
 * e feriados de Araguari da lista do TJMG (Portaria Conjunta 1798/2026):
 * Paixão de Cristo, Corpus Christi, 6/8 Bom Jesus da Cana Verde, 15/8 Nossa
 * Senhora da Abadia e 28/8 Dia da Cidade.
 */

const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000; // sem horário de verão desde 2019

export type TipoDia = "normal" | "feriado" | "a_confirmar";

export interface DiaLoja {
  /** "normal": abre no horário de sempre. "feriado": fechada, salvo a equipe dizer outra coisa. "a_confirmar": data em que o horário pode mudar. */
  tipo: TipoDia;
  nome: string | null;
  /** Horário de sempre daquele dia da semana (null = domingo, fechado). */
  abre: number | null;
  fecha: number | null;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function chave(d: Date): string {
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function somaDias(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86_400_000);
}

const FIXOS: Record<string, { nome: string; tipo: TipoDia }> = {
  "01-01": { nome: "Ano Novo (Confraternização Universal)", tipo: "feriado" },
  "04-21": { nome: "Tiradentes", tipo: "feriado" },
  "05-01": { nome: "Dia do Trabalho", tipo: "feriado" },
  "08-06": { nome: "Bom Jesus da Cana Verde, padroeiro de Araguari", tipo: "feriado" },
  "08-15": { nome: "Nossa Senhora da Abadia (Araguari)", tipo: "feriado" },
  "08-28": { nome: "Dia da Cidade de Araguari", tipo: "feriado" },
  "09-07": { nome: "Independência do Brasil", tipo: "feriado" },
  "10-12": { nome: "Nossa Senhora Aparecida", tipo: "feriado" },
  "11-02": { nome: "Finados", tipo: "feriado" },
  "11-15": { nome: "Proclamação da República", tipo: "feriado" },
  "11-20": { nome: "Dia da Consciência Negra", tipo: "feriado" },
  "12-24": { nome: "Véspera de Natal", tipo: "a_confirmar" },
  "12-25": { nome: "Natal", tipo: "feriado" },
  "12-31": { nome: "Véspera de Ano Novo", tipo: "a_confirmar" },
};

/** Dia (no fuso de Brasília) e o que a loja faz nele. */
export function diaDaLoja(agora: Date, diasAFrente = 0): DiaLoja & { data: Date; diaSemana: number } {
  const local = somaDias(new Date(agora.getTime() + FUSO_BRASILIA_MS), diasAFrente);
  const data = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  const diaSemana = data.getUTCDay();
  const abre = diaSemana === 0 ? null : 9;
  const fecha = diaSemana === 0 ? null : diaSemana === 6 ? 14 : 19;

  const p = pascoa(data.getUTCFullYear());
  const moveis: Record<string, { nome: string; tipo: TipoDia }> = {
    [chave(somaDias(p, -48))]: { nome: "Carnaval (segunda)", tipo: "a_confirmar" },
    [chave(somaDias(p, -47))]: { nome: "Carnaval (terça)", tipo: "a_confirmar" },
    [chave(somaDias(p, -46))]: { nome: "Quarta-feira de Cinzas", tipo: "a_confirmar" },
    [chave(somaDias(p, -2))]: { nome: "Sexta-feira da Paixão", tipo: "feriado" },
    [chave(somaDias(p, 60))]: { nome: "Corpus Christi", tipo: "feriado" },
  };
  const especial = moveis[chave(data)] ?? FIXOS[chave(data)];
  return { data, diaSemana, abre, fecha, tipo: especial?.tipo ?? "normal", nome: especial?.nome ?? null };
}

/** A loja está aberta agora com certeza? (dia normal, dentro do horário) */
export function lojaAbertaAgora(agora: Date): boolean {
  const d = diaDaLoja(agora);
  if (d.tipo !== "normal" || d.abre === null || d.fecha === null) return false;
  const h = new Date(agora.getTime() + FUSO_BRASILIA_MS).getUTCHours();
  return h >= d.abre && h < d.fecha;
}

/**
 * Follow-up e pergunta de encerrar (mensagem que a IA manda por conta
 * própria) param no fim de semana e em feriado (regra do dono, 02/01/2027).
 * Resposta a cliente que escreveu continua 24h.
 */
export function diaDeFollowup(agora: Date): boolean {
  const d = diaDaLoja(agora);
  return d.diaSemana !== 0 && d.diaSemana !== 6 && d.tipo === "normal";
}

const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function descreverDia(d: ReturnType<typeof diaDaLoja>, rotulo: string): string {
  const dataTxt = `${String(d.data.getUTCDate()).padStart(2, "0")}/${String(d.data.getUTCMonth() + 1).padStart(2, "0")}`;
  const cab = `${rotulo} (${NOMES_DIA[d.diaSemana]}, ${dataTxt})`;
  if (d.tipo === "feriado") return `${cab}: FERIADO (${d.nome}). A loja NÃO tem horário confirmado: não diga que está aberta nem chame o cliente pra vir nesse dia.`;
  if (d.tipo === "a_confirmar") return `${cab}: ${d.nome}. O horário pode mudar: não confirme horário desse dia, diga que a equipe confirma.`;
  if (d.abre === null) return `${cab}: fechada (domingo).`;
  return `${cab}: aberta das ${d.abre}h às ${d.fecha}h.`;
}

/** Linhas pro prompt da IA: hoje e os próximos 2 dias, e se a loja está aberta neste minuto. */
export function textoHorarioParaIA(agora: Date): string {
  const hoje = diaDaLoja(agora);
  const linhas = [
    descreverDia(hoje, "Hoje"),
    descreverDia(diaDaLoja(agora, 1), "Amanhã"),
    descreverDia(diaDaLoja(agora, 2), "Depois de amanhã"),
  ];
  const agoraTxt = lojaAbertaAgora(agora)
    ? "Neste momento a loja está ABERTA."
    : hoje.tipo === "normal"
      ? "Neste momento a loja está FECHADA."
      : "Neste momento a loja NÃO tem horário confirmado (veja Hoje).";
  return `HORÁRIO DA LOJA (calculado pelo sistema, com feriados nacionais e de Araguari):\n${linhas.join("\n")}\n${agoraTxt}`;
}
