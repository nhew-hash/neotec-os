/**
 * Funis de captação (tráfego pago Instagram/Facebook) — parte PURA, sem
 * banco: perguntas, regras de qualificação, validação de telefone e as
 * mensagens que vão pro WhatsApp. Usada pelas páginas (navegador) e pela
 * action que grava o lead (servidor), pra as duas aplicarem a MESMA regra.
 */

import { CAUCAO_MINIMO_PLANO, condicaoPlano, formatarReais, modeloPlano, modelosQueCabem, type ModeloPlano } from "@/config/boleto";

export type FunilId = "iphone_boleto" | "quero_meu_iphone" | "troque_seu_iphone";

export interface Opcao { valor: string; rotulo: string }

const op = (valor: string, rotulo: string): Opcao => ({ valor, rotulo });

// ---------------------------------------------------------------- opções

/** Faixas antigas de entrada (leads de antes de 02/01/2027). Hoje o caução é digitado em reais. */
export const ENTRADA_BOLETO: Opcao[] = [
  op("ate_599", "Menos de R$ 600"),
  op("600_999", "R$ 600 a R$ 999"),
  op("1000_1499", "R$ 1.000 a R$ 1.499"),
  op("1500_1999", "R$ 1.500 a R$ 1.999"),
  op("2000_2999", "R$ 2.000 a R$ 2.999"),
  op("3000_mais", "R$ 3.000 ou mais"),
];

export const MENSAL_BOLETO: Opcao[] = [
  op("300_400", "R$ 300 a R$ 400"),
  op("400_500", "R$ 400 a R$ 500"),
  op("500_700", "R$ 500 a R$ 700"),
  op("acima_700", "Acima de R$ 700"),
];

/**
 * Modelo do plano mensal: a chave da tabela do Crediário ("iphone_13_pro_max")
 * ou "outro". Os modelos vêm do banco, então aqui só se valida o formato.
 */
export const MODELO_BOLETO_VALIDO = /^(outro|iphone_[a-z0-9_]{1,30})$/;

/** "iphone_13_pro_max" → "iPhone 13 Pro Max"; "outro" → "Outro modelo". */
export function rotuloModeloBoleto(valor: string | null | undefined): string {
  if (!valor) return "—";
  if (valor === "outro") return "Outro modelo";
  if (!MODELO_BOLETO_VALIDO.test(valor)) return "—";
  return valor.split("_").map((p) => (p === "iphone" ? "iPhone" : /^\d/.test(p) ? p : p[0].toUpperCase() + p.slice(1))).join(" ");
}

/** Caução em reais: o valor digitado ("1600") ou o piso da faixa antiga ("600_999" → 600). */
export function valorCaucao(entrada: string | null | undefined): number {
  const e = (entrada ?? "").trim();
  if (/^\d{1,6}$/.test(e)) return Number(e);
  if (e === "ate_599") return 0;
  const piso = e.match(/^(\d+)_/);
  return piso ? Number(piso[1]) : 0;
}

export function rotuloCaucao(entrada: string | null | undefined): string {
  const e = (entrada ?? "").trim();
  return /^\d{1,6}$/.test(e) ? formatarReais(Number(e)) : rotuloDe(ENTRADA_BOLETO, e);
}

export const OBJETIVO_QUERO: Opcao[] = [
  op("primeiro", "Quero adquirir meu primeiro iPhone"),
  op("trocar", "Quero trocar meu iPhone atual"),
  op("outro_aparelho", "Já tenho iPhone e quero comprar outro"),
];

export const ENTRADA_QUERO: Opcao[] = [
  op("sem_entrada", "Sem entrada"),
  op("ate_600", "Até R$ 600"),
  op("600_1000", "R$ 600 a R$ 1.000"),
  op("1000_1500", "R$ 1.000 a R$ 1.500"),
  op("1500_2000", "R$ 1.500 a R$ 2.000"),
  op("acima_2000", "Acima de R$ 2.000"),
  op("iphone_usado", "Tenho um iPhone usado"),
];

export const PAGAMENTO_QUERO: Opcao[] = [
  op("pix", "Pix à vista"),
  op("cartao", "Cartão de crédito"),
  op("boleto", "Boleto/pagamento mensal"),
  op("entrada_cartao", "Entrada + parcelas no cartão"),
  op("entrada_mensal", "Entrada + pagamento mensal"),
];
export const MAX_PAGAMENTOS = 2;

export const MODELOS_QUERO: Opcao[] = [
  op("iphone_13", "iPhone 13"), op("iphone_14", "iPhone 14"), op("iphone_15", "iPhone 15"),
  op("iphone_16", "iPhone 16"), op("iphone_17", "iPhone 17"), op("iphone_pro", "iPhone Pro"),
  op("iphone_pro_max", "iPhone Pro Max"), op("nao_decidi", "Ainda não decidi"),
];

export const MODELOS_TROCA: Opcao[] = [
  op("iphone_13", "iPhone 13"), op("iphone_14", "iPhone 14"), op("iphone_15", "iPhone 15"),
  op("iphone_16", "iPhone 16"), op("iphone_17", "iPhone 17"), op("iphone_pro", "iPhone Pro"),
  op("iphone_pro_max", "iPhone Pro Max"), op("nao_decidi", "Ainda não decidi"),
];

export const DIFERENCA_TROCA: Opcao[] = [
  op("ate_500", "Até R$ 500"),
  op("500_1000", "R$ 500 a R$ 1.000"),
  op("1000_1500", "R$ 1.000 a R$ 1.500"),
  op("1500_2000", "R$ 1.500 a R$ 2.000"),
  op("acima_2000", "Acima de R$ 2.000"),
  op("nao_sei", "Ainda não sei"),
];

export function rotuloDe(opcoes: Opcao[], valor: string | null | undefined): string {
  return opcoes.find((o) => o.valor === valor)?.rotulo ?? "—";
}

// ---------------------------------------------------------------- respostas

export interface RespostasBoleto {
  entrada: string;
  temUsado: boolean;
  modeloUsado?: string;
  mensal: string;
  modeloDesejado: string;
  cidade?: string;
}

export interface RespostasQuero {
  objetivo: string;
  possuiIphone: boolean;
  modeloAtual?: string;
  entrada: string;
  pagamentos: string[];
  modeloDesejado: string;
}

export interface RespostasTroca {
  modeloAtual: string;
  modeloDesejado: string;
  diferenca: string;
}

export type RespostasFunil =
  | { funil: "iphone_boleto"; respostas: RespostasBoleto }
  | { funil: "quero_meu_iphone"; respostas: RespostasQuero }
  | { funil: "troque_seu_iphone"; respostas: RespostasTroca };

// ---------------------------------------------------------------- regras

export const MENSAGEM_SEM_REQUISITO_BOLETO =
  `Para continuar, o caução é a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}, ou você pode usar um iPhone usado no caução, avaliado na loja. Quando estiver preparado, será um prazer receber você na Neotec!`;

/**
 * Caução do modelo escolhido (tabela do Crediário) quando ele está na tabela;
 * senão o mínimo (R$ 400, o do iPhone 11). Regra do dono (02/01/2027).
 */
export function caucaoNecessario(modeloDesejado: string | null | undefined, tabela: ModeloPlano[] = []): number {
  return modeloPlano(tabela, modeloDesejado)?.caucao ?? CAUCAO_MINIMO_PLANO;
}

/**
 * iPhone no boleto: precisa do caução do modelo (ou do mínimo, se o modelo
 * não está na tabela) OU de um iPhone usado com o modelo informado, que é
 * avaliado na loja. Atender ao requisito NÃO é aprovação.
 */
export function boletoAtendeRequisito(
  r: Pick<RespostasBoleto, "entrada" | "temUsado" | "modeloUsado"> & { modeloDesejado?: string },
  tabela: ModeloPlano[] = [],
): boolean {
  if (r.temUsado) return Boolean(r.modeloUsado?.trim());
  if (!r.entrada) return false;
  return valorCaucao(r.entrada) >= caucaoNecessario(r.modeloDesejado, tabela);
}

/**
 * O caução não alcança o modelo escolhido: o texto pra pessoa e os modelos
 * que cabem no valor dela. null quando alcança, tem usado ou o modelo não
 * está na tabela.
 */
export function caucaoNaoAlcanca(
  r: Pick<RespostasBoleto, "entrada" | "temUsado" | "modeloDesejado">,
  tabela: ModeloPlano[],
): { mensagem: string; cabem: ModeloPlano[] } | null {
  if (r.temUsado) return null;
  const m = modeloPlano(tabela, r.modeloDesejado);
  const valor = valorCaucao(r.entrada);
  if (!m || valor >= m.caucao) return null;
  const cabem = modelosQueCabem(tabela, valor);
  const mais = [...tabela].sort((a, b) => a.caucao - b.caucao)[0];
  const mensagem = `Infelizmente, com ${formatarReais(valor)} de caução não dá pra pegar o ${m.rotulo}: o caução dele é ${formatarReais(m.caucao)}.`
    + (cabem.length ? " Com esse valor você consegue um destes:" : mais ? ` O menor caução hoje é o do ${mais.rotulo}: ${formatarReais(mais.caucao)}.` : "");
  return { mensagem, cabem };
}

/** Lead "qualificado" (pra priorizar o atendimento) — nunca significa aprovado. */
export function leadQualificado(l: RespostasFunil): boolean {
  if (l.funil === "iphone_boleto") return boletoAtendeRequisito({ ...l.respostas, modeloDesejado: undefined });
  if (l.funil === "troque_seu_iphone") return Boolean(l.respostas.modeloAtual.trim());
  const r = l.respostas;
  const temEntrada = !["sem_entrada", "ate_600", ""].includes(r.entrada);
  const pagaAVista = r.pagamentos.some((p) => p === "pix" || p === "cartao");
  return (r.possuiIphone && Boolean(r.modeloAtual?.trim())) || r.entrada === "iphone_usado" || temEntrada || pagaAVista;
}

// ---------------------------------------------------------------- telefone

/**
 * Celular/fixo brasileiro → só dígitos, SEM o 55 (mesmo formato de
 * `clientes.whatsapp`). Devolve null se não for um número válido:
 * DDD 11–99 e 8 dígitos (fixo) ou 9 dígitos começando por 9 (celular).
 */
export function normalizarTelefoneBR(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if ((d.length === 11 || d.length === 12) && d.startsWith("0")) d = d.slice(1); // 0 do DDD de longa distância
  if (d.length !== 10 && d.length !== 11) return null;
  const ddd = Number(d.slice(0, 2));
  if (ddd < 11 || ddd > 99 || d[0] === "0" || d[1] === "0") return null;
  if (d.length === 11 && d[2] !== "9") return null;
  if (d.length === 10 && !/[2-5]/.test(d[2])) return null; // fixo: 2 a 5
  return d;
}

/** Máscara de exibição: (34) 99999-9999. */
export function formatarTelefoneBR(entrada: string): string {
  const d = entrada.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// ---------------------------------------------------------------- WhatsApp

export function mensagemWhatsapp(l: RespostasFunil, nome: string, tabela: ModeloPlano[] = []): string {
  if (l.funil === "iphone_boleto") {
    const r = l.respostas;
    const m = modeloPlano(tabela, r.modeloDesejado);
    return [
      "Olá! Vim pelo anúncio de iPhone no boleto da Neotec.",
      "",
      `Nome: ${nome}`,
      `Caução: ${rotuloCaucao(r.entrada)}`,
      `Possui iPhone usado: ${r.temUsado ? "Sim" : "Não"}`,
      `Modelo do usado: ${r.temUsado ? r.modeloUsado?.trim() || "—" : "—"}`,
      `Valor mensal disponível: ${rotuloDe(MENSAL_BOLETO, r.mensal)}`,
      `Modelo desejado: ${m?.rotulo ?? rotuloModeloBoleto(r.modeloDesejado)}`,
      ...(m ? [`Condição da tabela: ${condicaoPlano(m)}/mês`] : []),
      ...(r.cidade?.trim() ? [`Cidade: ${r.cidade.trim()}`] : []),
      "",
      "Quero fechar o plano mensal.",
    ].join("\n");
  }
  if (l.funil === "quero_meu_iphone") {
    const r = l.respostas;
    return [
      "Olá! Vim pela página Quero meu iPhone da Neotec.",
      "",
      `Nome: ${nome}`,
      `Objetivo: ${rotuloDe(OBJETIVO_QUERO, r.objetivo)}`,
      `Já possui iPhone: ${r.possuiIphone ? `Sim (${r.modeloAtual?.trim() || "modelo não informado"})` : "Não"}`,
      `Entrada disponível: ${rotuloDe(ENTRADA_QUERO, r.entrada)}`,
      `Forma de pagamento: ${r.pagamentos.map((p) => rotuloDe(PAGAMENTO_QUERO, p)).join(" e ") || "—"}`,
      `Modelo desejado: ${rotuloDe(MODELOS_QUERO, r.modeloDesejado)}`,
      "",
      "Quero conhecer as opções e condições.",
    ].join("\n");
  }
  const r = l.respostas;
  return [
    "Olá! Quero trocar meu iPhone na Neotec.",
    "",
    `Nome: ${nome}`,
    `iPhone que tenho hoje: ${r.modeloAtual.trim()}`,
    `Modelo que quero: ${rotuloDe(MODELOS_TROCA, r.modeloDesejado)}`,
    `Quanto pretendo investir na diferença: ${rotuloDe(DIFERENCA_TROCA, r.diferenca)}`,
    "",
    "Gostaria de agendar a avaliação presencial do meu aparelho.",
  ].join("\n");
}

/** Mensagem do botão "Prefere atendimento rápido?" (pula o formulário). */
export const MENSAGEM_RAPIDA: Record<FunilId, string> = {
  iphone_boleto: "Olá! Vim pelo anúncio de iPhone no boleto da Neotec e quero saber mais.",
  quero_meu_iphone: "Olá! Vim pela página Quero meu iPhone da Neotec e quero saber mais.",
  troque_seu_iphone: "Olá! Quero trocar meu iPhone na Neotec e saber como funciona a avaliação.",
};

export const NOME_FUNIL: Record<FunilId, string> = {
  iphone_boleto: "iPhone no boleto",
  quero_meu_iphone: "Quero meu iPhone",
  troque_seu_iphone: "Troque seu iPhone",
};

/** Resumo de uma linha pro título do card no CRM. */
export function tituloCardCrm(l: RespostasFunil, nome: string): string {
  const modelo =
    l.funil === "iphone_boleto" ? rotuloModeloBoleto(l.respostas.modeloDesejado)
    : l.funil === "quero_meu_iphone" ? rotuloDe(MODELOS_QUERO, l.respostas.modeloDesejado)
    : rotuloDe(MODELOS_TROCA, l.respostas.modeloDesejado);
  return `${NOME_FUNIL[l.funil]} · ${modelo} · ${nome}`;
}

// ---------------------------------------------------------------- painel

export const STATUS_LEAD = [
  { valor: "novo", rotulo: "Novo" },
  { valor: "qualificado", rotulo: "Qualificado" },
  { valor: "aguardando_contato", rotulo: "Aguardando contato" },
  { valor: "visita_agendada", rotulo: "Visita agendada" },
  { valor: "compareceu", rotulo: "Compareceu" },
  { valor: "negociacao", rotulo: "Negociação" },
  { valor: "venda", rotulo: "Venda" },
  { valor: "perdido", rotulo: "Perdido" },
] as const;

export type StatusLead = (typeof STATUS_LEAD)[number]["valor"];

export function statusLeadValido(s: string): s is StatusLead {
  return STATUS_LEAD.some((x) => x.valor === s);
}

/** Respostas em pares "pergunta: resposta" (mesmo texto da mensagem do WhatsApp). */
export function resumoRespostas(l: RespostasFunil): string[] {
  try {
    return mensagemWhatsapp(l, "")
      .split("\n")
      .filter((linha) => linha.includes(": ") && !linha.startsWith("Nome:"));
  } catch {
    return [];
  }
}
