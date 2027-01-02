import type { InvestidorMovimento, TipoMovimentoInvestidor } from "@/types";

/**
 * Extrato do investidor (Fase 287): transforma os movimentos em linhas de
 * entrada/saída com o saldo do capital depois de cada uma.
 *
 * - aporte         → entrada, soma no capital (dinheiro que o investidor mandou)
 * - reinvestimento → entrada, soma no capital (lucro que ficou investido, sem Pix)
 * - saque          → saída, tira do capital (devolução de capital)
 * - retorno        → saída, NÃO mexe no capital (lucro pago ao investidor)
 *
 * Arquivo sem "use client" e sem import de .service.ts, pra poder ser usado
 * tanto no painel da equipe quanto no painel do investidor.
 */

export const ROTULO_MOVIMENTO: Record<TipoMovimentoInvestidor, string> = {
  aporte: "Aporte",
  reinvestimento: "Lucro reinvestido",
  saque: "Devolução de capital",
  retorno: "Retorno pago",
};

export function ehEntrada(tipo: TipoMovimentoInvestidor): boolean {
  return tipo === "aporte" || tipo === "reinvestimento";
}

export function mexeNoCapital(tipo: TipoMovimentoInvestidor): boolean {
  return tipo !== "retorno";
}

export interface LinhaExtrato {
  id: string;
  data: string;
  tipo: TipoMovimentoInvestidor;
  rotulo: string;
  observacao: string | null;
  entrada: boolean;
  valor: number;
  /** Capital investido depois deste movimento. */
  saldoCapital: number;
}

export interface Extrato {
  /** Mais recente primeiro (como o painel mostra). */
  linhas: LinhaExtrato[];
  totalEntradas: number;
  totalSaidas: number;
  capitalAtual: number;
  totalRetornos: number;
  totalReinvestido: number;
  /** Retornos pagos + lucro que ficou reinvestido. */
  lucroGerado: number;
  /** Quanto o investidor recebeu (retornos) em cada mês, do mais recente pro mais antigo. */
  retornosPorMes: { mes: string; rotulo: string; total: number; quantidade: number }[];
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Mês (AAAA-MM) no horário de Brasília, pra um Pix às 22h do dia 30 não cair no mês seguinte. */
export function mesBrasilia(data: string): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(new Date(data));
  const ano = partes.find((p) => p.type === "year")?.value;
  const mes = partes.find((p) => p.type === "month")?.value;
  return `${ano}-${mes}`;
}

function rotuloMes(mes: string): string {
  const [ano, m] = mes.split("-");
  return `${MESES[Number(m) - 1]}/${ano}`;
}

const centavos = (v: number) => Math.round(Number(v) * 100);

export function montarExtrato(movimentos: Pick<InvestidorMovimento, "id" | "data" | "tipo" | "valor" | "observacao">[]): Extrato {
  const ordenados = [...movimentos].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());

  let capital = 0;
  let entradas = 0;
  let saidas = 0;
  let retornos = 0;
  let reinvestido = 0;
  const linhas: LinhaExtrato[] = [];
  const porMes = new Map<string, { total: number; quantidade: number }>();

  for (const m of ordenados) {
    const valor = centavos(m.valor);
    const entrada = ehEntrada(m.tipo);
    if (entrada) entradas += valor;
    else saidas += valor;
    if (mexeNoCapital(m.tipo)) capital += entrada ? valor : -valor;
    if (m.tipo === "retorno") {
      retornos += valor;
      const chave = mesBrasilia(m.data);
      const atual = porMes.get(chave) ?? { total: 0, quantidade: 0 };
      porMes.set(chave, { total: atual.total + valor, quantidade: atual.quantidade + 1 });
    }
    if (m.tipo === "reinvestimento") reinvestido += valor;

    linhas.push({
      id: m.id,
      data: m.data,
      tipo: m.tipo,
      rotulo: ROTULO_MOVIMENTO[m.tipo] ?? m.tipo,
      observacao: m.observacao,
      entrada,
      valor: valor / 100,
      saldoCapital: capital / 100,
    });
  }

  return {
    linhas: linhas.reverse(),
    totalEntradas: entradas / 100,
    totalSaidas: saidas / 100,
    capitalAtual: capital / 100,
    totalRetornos: retornos / 100,
    totalReinvestido: reinvestido / 100,
    lucroGerado: (retornos + reinvestido) / 100,
    retornosPorMes: [...porMes.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([mes, v]) => ({ mes, rotulo: rotuloMes(mes), total: v.total / 100, quantidade: v.quantidade })),
  };
}

/** Lucro que cada telefone vendido costuma render pro investidor (regra do Nhew, 22/12/2026). */
export const LUCRO_ESTIMADO_POR_TELEFONE = 100;

export interface PrevisaoMes {
  rotuloMes: string;
  recebidoNoMes: number;
  telefones: number;
  /** Quanto ainda pode entrar se todos os telefones na loja venderem. */
  potencialRestante: number;
}

/** Previsão do mês: o que já entrou no mês + até R$ 100 por telefone dele que ainda está na loja. Estimativa, não garantia. */
export function preverMes(extrato: Extrato, telefonesNaLoja: number, agora: Date = new Date()): PrevisaoMes {
  const mes = mesBrasilia(agora.toISOString());
  const recebido = extrato.retornosPorMes.find((m) => m.mes === mes)?.total ?? 0;
  return {
    rotuloMes: rotuloMes(mes),
    recebidoNoMes: recebido,
    telefones: telefonesNaLoja,
    potencialRestante: telefonesNaLoja * LUCRO_ESTIMADO_POR_TELEFONE,
  };
}
