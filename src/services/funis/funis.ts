/**
 * Funis de captação (tráfego pago Instagram/Facebook) — parte PURA, sem
 * banco: perguntas, regras de qualificação, validação de telefone e as
 * mensagens que vão pro WhatsApp. Usada pelas páginas (navegador) e pela
 * action que grava o lead (servidor), pra as duas aplicarem a MESMA regra.
 */

import { MODELOS_BOLETO_TABELA, modeloBoleto, formatarReais } from "@/config/boleto";

export type FunilId = "iphone_boleto" | "quero_meu_iphone" | "troque_seu_iphone";

export interface Opcao { valor: string; rotulo: string }

const op = (valor: string, rotulo: string): Opcao => ({ valor, rotulo });

// ---------------------------------------------------------------- opções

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

export const MODELOS_BOLETO: Opcao[] = [
  ...MODELOS_BOLETO_TABELA.map((x) => op(x.valor, x.rotulo)),
  op("outro", "Outro modelo"),
];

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
  "Para continuar, precisamos que você tenha uma entrada mínima de R$ 600 ou um iPhone usado para avaliação. Quando estiver preparado, será um prazer receber você na Neotec!";

/**
 * iPhone no boleto: precisa de entrada mínima de R$ 600 OU de um iPhone
 * usado (com o modelo informado). Atender ao requisito NÃO é aprovação —
 * a consulta e a avaliação do usado são presenciais.
 */
export function boletoAtendeRequisito(r: Pick<RespostasBoleto, "entrada" | "temUsado" | "modeloUsado">): boolean {
  if (r.temUsado) return Boolean(r.modeloUsado?.trim());
  return Boolean(r.entrada) && r.entrada !== "ate_599";
}

/** Lead "qualificado" (pra priorizar o atendimento) — nunca significa aprovado. */
export function leadQualificado(l: RespostasFunil): boolean {
  if (l.funil === "iphone_boleto") return boletoAtendeRequisito(l.respostas);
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

export function mensagemWhatsapp(l: RespostasFunil, nome: string): string {
  if (l.funil === "iphone_boleto") {
    const r = l.respostas;
    return [
      "Olá! Vim pelo anúncio de iPhone no boleto da Neotec.",
      "",
      `Nome: ${nome}`,
      `Entrada: ${rotuloDe(ENTRADA_BOLETO, r.entrada)}`,
      `Possui iPhone usado: ${r.temUsado ? "Sim" : "Não"}`,
      `Modelo do usado: ${r.temUsado ? r.modeloUsado?.trim() || "—" : "—"}`,
      `Valor mensal disponível: ${rotuloDe(MENSAL_BOLETO, r.mensal)}`,
      `Modelo desejado: ${rotuloDe(MODELOS_BOLETO, r.modeloDesejado)}`,
      ...(modeloBoleto(r.modeloDesejado) ? [`Parcela anunciada: a partir de ${formatarReais(modeloBoleto(r.modeloDesejado)!.aPartirDe)}/mês`] : []),
      ...(r.cidade?.trim() ? [`Cidade: ${r.cidade.trim()}`] : []),
      "",
      "Gostaria de agendar uma visita presencial.",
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
    l.funil === "iphone_boleto" ? rotuloDe(MODELOS_BOLETO, l.respostas.modeloDesejado)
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
