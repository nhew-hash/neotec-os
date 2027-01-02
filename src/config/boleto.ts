/**
 * Plano mensal do iPhone (a página "iPhone no boleto" e os cards da loja).
 *
 * Os valores NÃO ficam mais no código: vêm da tabela do Crediário
 * (`ci_condicoes`, modalidade neoloc), a mesma que a IA do WhatsApp usa.
 * Regra do dono (02/01/2027): preço fixo por modelo, só iPhone seminovo,
 * e o valor de "entrada" da tabela é o CAUÇÃO. Mudou a tabela no
 * Crediário, muda o site e a IA juntos.
 *
 * Este arquivo é puro (roda no navegador e no servidor). Quem busca a
 * tabela no banco é `services/loja/plano-mensal.service.ts`.
 */

/**
 * Caução mínimo pra ter um iPhone no plano, dito quando o modelo ainda não
 * é conhecido ("caução a partir de R$ 400", o do iPhone 11; decisão do dono em 02/01/2027). Regra do dono: com o modelo
 * escolhido, mostra o caução DAQUELE modelo, nunca este número.
 */
export const CAUCAO_MINIMO_PLANO = 400;

export interface ModeloPlano {
  /** Chave estável: "iphone_13_pro_max". */
  valor: string;
  /** Como está na tabela: "iPhone 13 Pro Max". */
  rotulo: string;
  caucao: number;
  parcelas: number;
  parcela: number;
}

export interface LinhaTabelaPlano {
  modelo: string;
  entrada: number | string;
  parcelas: number;
  valor_parcela: number | string;
}

/** "iPhone 13 Pro Max" → "iphone_13_pro_max". */
export function chaveModelo(modelo: string): string {
  return modelo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/** Linhas do banco → modelos do plano, do caução menor pro maior. Ignora linha sem número válido. */
export function montarTabelaPlano(linhas: LinhaTabelaPlano[]): ModeloPlano[] {
  const vistos = new Set<string>();
  return linhas
    .map((l) => ({ valor: chaveModelo(l.modelo), rotulo: l.modelo.trim(), caucao: Number(l.entrada), parcelas: Number(l.parcelas), parcela: Number(l.valor_parcela) }))
    .filter((m) => m.valor && m.caucao > 0 && m.parcelas > 0 && m.parcela > 0 && !vistos.has(m.valor) && vistos.add(m.valor))
    .sort((a, b) => a.caucao - b.caucao || a.parcela - b.parcela || a.rotulo.localeCompare(b.rotulo));
}

export function modeloPlano(tabela: ModeloPlano[], valor: string | null | undefined): ModeloPlano | null {
  return tabela.find((x) => x.valor === valor) ?? null;
}

/**
 * Acha o modelo da tabela pelo nome de um produto ("iPhone 15 Pro Max 256GB
 * Seminovo" → iPhone 15 Pro Max). Pega o nome mais comprido que casa, pra
 * "13 Pro Max" não virar "13". Plus, mini, e e Air não casam com o modelo
 * base. Devolve null quando o modelo não está na tabela.
 */
export function modeloPlanoPorNome(tabela: ModeloPlano[], nome: string | null | undefined): ModeloPlano | null {
  const n = ` ${chaveModelo(nome ?? "").replace(/_/g, " ")} `;
  let melhor: ModeloPlano | null = null;
  for (const m of tabela) {
    const alvo = ` ${m.valor.replace(/_/g, " ")} `;
    const i = n.indexOf(alvo);
    if (i < 0) continue;
    const depois = n.slice(i + alvo.length).trimStart().split(" ")[0];
    if (["plus", "mini", "e", "air", "pro", "max"].includes(depois)) continue;
    if (!melhor || m.valor.length > melhor.valor.length) melhor = m;
  }
  return melhor;
}

/** Menor parcela da tabela ("parcelas a partir de R$ X/mês"). */
export function menorParcela(tabela: ModeloPlano[]): number | null {
  return tabela.length ? Math.min(...tabela.map((m) => m.parcela)) : null;
}

/** Modelos cujo caução cabe no valor que a pessoa tem, do mais caro pro mais barato. */
export function modelosQueCabem(tabela: ModeloPlano[], caucao: number): ModeloPlano[] {
  return tabela.filter((m) => m.caucao <= caucao).sort((a, b) => b.caucao - a.caucao || b.parcela - a.parcela);
}

/** Três modelos em destaque: os preferidos que estão na tabela, completando com os de caução maior. */
export function modelosDestaque(tabela: ModeloPlano[]): ModeloPlano[] {
  const preferidos = ["iphone_17_pro_max", "iphone_16_pro_max", "iphone_13_pro_max"];
  const escolhidos = preferidos.map((v) => modeloPlano(tabela, v)).filter((m): m is ModeloPlano => Boolean(m));
  for (const m of [...tabela].reverse()) {
    if (escolhidos.length >= 3) break;
    if (!escolhidos.includes(m)) escolhidos.push(m);
  }
  return escolhidos.slice(0, 3);
}

export const formatarReais = (v: number) => `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;

/** "caução de R$ 1.600 + 12x de R$ 350" */
export const condicaoPlano = (m: ModeloPlano) => `caução de ${formatarReais(m.caucao)} + ${m.parcelas}x de ${formatarReais(m.parcela)}`;
