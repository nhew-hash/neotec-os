/**
 * Condições do iPhone no boleto (pagamento mensal) — ÚNICO lugar com esses
 * números. Usado pelo funil /iphone-boleto, pela página principal da loja e
 * pelos cards do catálogo. Os valores são "a partir de" por mês: a condição
 * final é confirmada pessoalmente na loja.
 */

/** Entrada mínima para QUALQUER aparelho (ou um iPhone usado como entrada). */
export const ENTRADA_MINIMA_BOLETO = 600;

/** Menor parcela anunciada ("parcelas a partir de R$ 300/mês"). */
export const PARCELA_MINIMA_BOLETO = 300;

export interface ModeloBoleto {
  valor: string;
  rotulo: string;
  /** Parcela mensal "a partir de", em reais. */
  aPartirDe: number;
  geracao: number;
}

const m = (valor: string, rotulo: string, aPartirDe: number, geracao: number): ModeloBoleto => ({
  valor, rotulo, aPartirDe: Math.max(aPartirDe, PARCELA_MINIMA_BOLETO), geracao,
});

export const MODELOS_BOLETO_TABELA: ModeloBoleto[] = [
  m("iphone_13", "iPhone 13", 300, 13),
  m("iphone_13_pro", "iPhone 13 Pro", 350, 13),
  m("iphone_13_pro_max", "iPhone 13 Pro Max", 400, 13),
  m("iphone_14", "iPhone 14", 300, 14),
  m("iphone_14_pro", "iPhone 14 Pro", 410, 14),
  m("iphone_14_pro_max", "iPhone 14 Pro Max", 420, 14),
  m("iphone_15", "iPhone 15", 415, 15),
  m("iphone_15_pro", "iPhone 15 Pro", 440, 15),
  m("iphone_15_pro_max", "iPhone 15 Pro Max", 570, 15),
  m("iphone_16", "iPhone 16", 415, 16),
  m("iphone_16_pro", "iPhone 16 Pro", 440, 16),
  m("iphone_16_pro_max", "iPhone 16 Pro Max", 530, 16),
  m("iphone_17", "iPhone 17", 560, 17),
  m("iphone_17_pro", "iPhone 17 Pro", 660, 17),
  m("iphone_17_pro_max", "iPhone 17 Pro Max", 700, 17),
];

/** Modelos em destaque no "Quanto fica a parcela do seu iPhone?". */
export const MODELOS_BOLETO_DESTAQUE = ["iphone_17_pro_max", "iphone_15_pro_max", "iphone_16"] as const;

export function modeloBoleto(valor: string | null | undefined): ModeloBoleto | null {
  return MODELOS_BOLETO_TABELA.find((x) => x.valor === valor) ?? null;
}

/**
 * Acha o modelo pelo nome de um produto do catálogo ("iPhone 15 Pro Max
 * 256GB Seminovo" → iphone_15_pro_max). Devolve null quando não é iPhone
 * da tabela (ex.: iPhone 12, iPhone 14 Plus, Android).
 */
export function modeloBoletoPorNome(nome: string | null | undefined): ModeloBoleto | null {
  const n = (nome ?? "").toLowerCase().replace(/\s+/g, " ");
  const g = n.match(/iphone (1[3-7])(?!\d)/);
  if (!g) return null;
  if (/\b(plus|mini|air|e)\b/.test(n.slice(g.index! + g[0].length, g.index! + g[0].length + 6))) return null;
  const resto = n.slice(g.index! + g[0].length);
  const sufixo = /^\s*pro max/.test(resto) ? "_pro_max" : /^\s*pro\b/.test(resto) ? "_pro" : "";
  return modeloBoleto(`iphone_${g[1]}${sufixo}`);
}

export const formatarReais = (v: number) => `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
