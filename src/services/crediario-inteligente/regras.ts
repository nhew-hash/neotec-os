/**
 * Crediário Inteligente Neotec — regras de negócio puras (sem banco, sem tela).
 *
 * Princípios (do dono):
 * - O cliente não escolhe o telefone primeiro: a Neotec apresenta os aparelhos
 *   pelo orçamento (entrada + quanto paga por mês).
 * - A tabela comercial (entrada + parcelas) é do dono e NUNCA é recalculada a
 *   partir do custo de aquisição.
 * - Recuperação de capital é indicador interno de gestão: não muda o que se
 *   oferece ao cliente.
 */

export type Modalidade = "neoloc" | "parcelex";

// ---------------------------------------------------------------------------
// CPF e telefone
// ---------------------------------------------------------------------------

export function soDigitos(v: string | null | undefined): string {
  return (v ?? "").replace(/\D/g, "");
}

/** CPF com dígitos verificadores válidos (rejeita 000.000.000-00 etc.). */
export function cpfValido(cpf: string): boolean {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(d.slice(0, 9), 10) === Number(d[9]) && dv(d.slice(0, 10), 11) === Number(d[10]);
}

export function formatarCpf(cpf: string): string {
  const d = soDigitos(cpf);
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}

/** CPF mascarado para listas (LGPD): ***.456.789-** */
export function mascararCpf(cpf: string | null | undefined): string {
  const d = soDigitos(cpf);
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : "—";
}

// ---------------------------------------------------------------------------
// Composição da entrada e primeira parcela
// ---------------------------------------------------------------------------

export type ComposicaoEntrada = "dinheiro_e_usado" | "somente_usado" | "somente_dinheiro" | "sem_entrada";

export type Entrada = {
  dinheiro: number;
  usado: number;
  total: number;
  composicao: ComposicaoEntrada;
  /**
   * Regra comercial da Neotec (NeoLoc): entrada SÓ com aparelho usado exige a
   * 1ª parcela paga para seguir com a contratação e a retirada (o cliente
   * continua com o usado até buscar o novo). Nas outras composições valem só
   * os pagamentos normais do contrato. Nunca se aplica à Parcelex, que tem as
   * próprias regras de entrada.
   */
  exigePrimeiraParcela: boolean;
};

function valor(v: number | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

export function comporEntrada(input: { dinheiro?: number | null; usado?: number | null }, modalidade: Modalidade | null = "neoloc"): Entrada {
  const dinheiro = valor(input.dinheiro);
  const usado = valor(input.usado);
  const composicao: ComposicaoEntrada = dinheiro > 0 && usado > 0 ? "dinheiro_e_usado" : usado > 0 ? "somente_usado" : dinheiro > 0 ? "somente_dinheiro" : "sem_entrada";
  return {
    dinheiro,
    usado,
    total: Math.round((dinheiro + usado) * 100) / 100,
    composicao,
    exigePrimeiraParcela: modalidade !== "parcelex" && composicao === "somente_usado",
  };
}

export const ROTULO_COMPOSICAO: Record<ComposicaoEntrada, string> = {
  dinheiro_e_usado: "Dinheiro + aparelho usado",
  somente_usado: "Somente aparelho usado",
  somente_dinheiro: "Somente dinheiro",
  sem_entrada: "Sem entrada",
};

// ---------------------------------------------------------------------------
// Escada de upgrade
// ---------------------------------------------------------------------------

export type Disponibilidade = "em_estoque" | "sob_encomenda" | "a_confirmar" | "indisponivel";

export type AparelhoCatalogo = {
  id: string;
  tipo: "lacrado" | "seminovo" | "especial";
  modelo: string; // "iPhone 13 Pro Max"
  armazenamento: string | null; // "256GB"
  cor: string | null;
  condicao: string | null; // ex.: "Tela e bateria trocadas"
  disponibilidade: Disponibilidade;
  prazoReposicaoDias: number | null;
  ativo: boolean;
};

export type CondicaoComercial = {
  id: string;
  modelo: string; // chave: "iPhone 13" vale para todos os armazenamentos do iPhone 13
  modalidade: Modalidade;
  entrada: number;
  parcelas: number;
  valorParcela: number;
  ativo: boolean;
};

/** Normaliza o nome do modelo para casar aparelho ↔ condição ("iphone 13 pro max"). */
export function chaveModelo(modelo: string): string {
  return modelo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type Faixa = "cabe" | "mais_100" | "mais_200" | "mais_300" | "acima";

export const ROTULO_FAIXA: Record<Faixa, string> = {
  cabe: "Cabe no orçamento",
  mais_100: "Com até R$ 100 a mais de entrada",
  mais_200: "Com até R$ 200 a mais de entrada",
  mais_300: "Com até R$ 300 a mais de entrada",
  acima: "Outras opções",
};

export type OpcaoEscada = {
  aparelho: AparelhoCatalogo;
  condicao: CondicaoComercial;
  /** Quanto falta de entrada (0 = a entrada do cliente já cobre). */
  faltaEntrada: number;
  /** Quanto a entrada do cliente passa da exigida (fica com o cliente; a condição não muda). */
  sobraEntrada: number;
  parcelaCabe: boolean;
  /** Quanto a parcela passa da capacidade mensal informada (0 quando cabe). */
  excessoParcela: number;
  faixa: Faixa;
  totalCondicao: number; // entrada + parcelas × valor (da tabela, sem recalcular)
  disponivelParaVenda: boolean; // só "em estoque" é apresentado como disponível
};

export function faixaPorFalta(falta: number): Faixa {
  if (falta <= 0) return "cabe";
  if (falta <= 100) return "mais_100";
  if (falta <= 200) return "mais_200";
  if (falta <= 300) return "mais_300";
  return "acima";
}

/**
 * Monta a escada: cada aparelho ativo com condição cadastrada para a
 * modalidade. Aparelho sem condição não entra (não se inventa condição).
 * Ordem: primeiro o que cabe (do mais completo para o mais simples), depois os
 * upgrades pela proximidade do orçamento; disponíveis antes dos sob encomenda.
 * Parcela acima da capacidade nunca é escondida: vem marcada (excessoParcela).
 */
export function montarEscada(
  aparelhos: AparelhoCatalogo[],
  condicoes: CondicaoComercial[],
  orcamento: { entradaTotal: number; capacidadeMensal: number },
  modalidade: Modalidade = "neoloc",
): OpcaoEscada[] {
  const porModelo = new Map<string, CondicaoComercial>();
  for (const c of condicoes) if (c.ativo && c.modalidade === modalidade) porModelo.set(chaveModelo(c.modelo), c);
  const entrada = valor(orcamento.entradaTotal);
  const capacidade = valor(orcamento.capacidadeMensal);

  const opcoes: OpcaoEscada[] = [];
  for (const a of aparelhos) {
    if (!a.ativo || a.disponibilidade === "indisponivel") continue;
    const c = porModelo.get(chaveModelo(a.modelo));
    if (!c) continue;
    const falta = Math.max(0, Math.round((c.entrada - entrada) * 100) / 100);
    const excesso = Math.max(0, Math.round((c.valorParcela - capacidade) * 100) / 100);
    opcoes.push({
      aparelho: a,
      condicao: c,
      faltaEntrada: falta,
      sobraEntrada: Math.max(0, Math.round((entrada - c.entrada) * 100) / 100),
      parcelaCabe: excesso === 0,
      excessoParcela: excesso,
      faixa: faixaPorFalta(falta),
      totalCondicao: Math.round((c.entrada + c.parcelas * c.valorParcela) * 100) / 100,
      disponivelParaVenda: a.disponibilidade === "em_estoque",
    });
  }

  const ordemDisp: Record<Disponibilidade, number> = { em_estoque: 0, sob_encomenda: 1, a_confirmar: 2, indisponivel: 3 };
  return opcoes.sort((x, y) => {
    // Parcela que cabe antes da que não cabe.
    if (x.parcelaCabe !== y.parcelaCabe) return x.parcelaCabe ? -1 : 1;
    // Dentro do orçamento: o melhor aparelho (maior entrada da tabela) primeiro.
    if (x.faixa === "cabe" && y.faixa === "cabe") {
      if (x.condicao.entrada !== y.condicao.entrada) return y.condicao.entrada - x.condicao.entrada;
    } else if (x.faltaEntrada !== y.faltaEntrada) {
      return x.faltaEntrada - y.faltaEntrada; // upgrades: mais perto do orçamento primeiro
    }
    if (ordemDisp[x.aparelho.disponibilidade] !== ordemDisp[y.aparelho.disponibilidade]) return ordemDisp[x.aparelho.disponibilidade] - ordemDisp[y.aparelho.disponibilidade];
    return x.aparelho.modelo.localeCompare(y.aparelho.modelo);
  });
}

/** Agrupa a escada nas faixas da apresentação ao cliente. */
export function agruparEscada(opcoes: OpcaoEscada[]): { faixa: Faixa | "parcela_acima"; opcoes: OpcaoEscada[] }[] {
  const grupos = new Map<Faixa | "parcela_acima", OpcaoEscada[]>();
  for (const o of opcoes) {
    const chave = o.parcelaCabe ? o.faixa : "parcela_acima";
    grupos.set(chave, [...(grupos.get(chave) ?? []), o]);
  }
  const ordem: (Faixa | "parcela_acima")[] = ["cabe", "mais_100", "mais_200", "mais_300", "acima", "parcela_acima"];
  return ordem.filter((f) => grupos.has(f)).map((f) => ({ faixa: f, opcoes: grupos.get(f)! }));
}

// ---------------------------------------------------------------------------
// Parcelex (retorno real da plataforma, registrado pelo vendedor)
// ---------------------------------------------------------------------------

export type RetornoParcelex = {
  resultado: "aprovado" | "recusado" | "pendente";
  limite: number | null;
  entradaExigida: number | null; // null/0 = Parcelex aceita sem entrada
};

/**
 * Entrada a cobrar na Parcelex: se a plataforma exige entrada, vale a dela
 * (nunca substituída). Se aceita sem entrada, a Neotec pode aplicar a sua
 * entrada comercial — desde que caiba no limite aprovado.
 */
export function entradaParcelex(retorno: RetornoParcelex, entradaComercialNeotec: number | null): { valor: number; origem: "parcelex" | "neotec" | "nenhuma" } {
  const exigida = valor(retorno.entradaExigida);
  if (exigida > 0) return { valor: exigida, origem: "parcelex" };
  const neotec = valor(entradaComercialNeotec);
  return neotec > 0 ? { valor: neotec, origem: "neotec" } : { valor: 0, origem: "nenhuma" };
}

/** Diferença a pagar quando o aparelho passa do limite aprovado (limite ≠ contratação concluída). */
export function diferencaLimite(precoVenda: number, entrada: number, limite: number | null): number {
  if (limite == null) return 0;
  return Math.max(0, Math.round((valor(precoVenda) - valor(entrada) - valor(limite)) * 100) / 100);
}

// ---------------------------------------------------------------------------
// Recuperação do capital (indicador interno)
// ---------------------------------------------------------------------------

export type ClasseRecuperacao = "ideal" | "aceitavel" | "atencao";

export const ROTULO_RECUPERACAO: Record<ClasseRecuperacao, string> = {
  ideal: "Ideal",
  aceitavel: "Aceitável",
  atencao: "Atenção",
};

export type Recebimento = {
  natureza: "entrada_dinheiro" | "primeira_parcela" | "parcela" | "antecipacao" | "outro";
  /** Valor bruto (ex.: parcelas antecipadas antes da taxa). */
  valorBruto: number;
  /** Taxa/desconto bancário (antecipação). */
  taxa: number;
  confirmado: boolean;
};

/**
 * RECUPERAÇÃO = entrada em dinheiro + líquido das antecipações + outros
 * valores EFETIVAMENTE recebidos (confirmados). Previsão não conta como
 * recebido; antecipação conta pelo líquido (bruto − taxa).
 * O valor do aparelho usado não é dinheiro: fica fora (é estoque a vender).
 */
export function calcularRecuperacao(custoAparelho: number, recebimentos: Recebimento[]) {
  const custo = valor(custoAparelho);
  let recebido = 0;
  let previsto = 0;
  for (const r of recebimentos) {
    const liquido = Math.max(0, valor(r.valorBruto) - valor(r.taxa));
    if (r.confirmado) recebido += liquido;
    else previsto += liquido;
  }
  recebido = Math.round(recebido * 100) / 100;
  previsto = Math.round(previsto * 100) / 100;
  const falta = Math.max(0, Math.round((custo - recebido) * 100) / 100);
  const classe: ClasseRecuperacao = falta === 0 ? "ideal" : falta <= 300 ? "aceitavel" : "atencao";
  return {
    custo,
    recebido,
    previsto,
    falta,
    percentual: custo > 0 ? Math.round((recebido / custo) * 1000) / 10 : 0,
    classe: custo > 0 ? classe : ("atencao" as ClasseRecuperacao),
    /** Se tudo o que está previsto entrar, como fica (só para planejamento). */
    faltaSePrevistoEntrar: Math.max(0, Math.round((custo - recebido - previsto) * 100) / 100),
  };
}

// ---------------------------------------------------------------------------
// Status do atendimento
// ---------------------------------------------------------------------------

export const STATUS = [
  "atendimento_iniciado",
  "cadastro_incompleto",
  "aguardando_escolha_proposta",
  "simulacao_concluida",
  "aguardando_autorizacao",
  "analise_em_andamento",
  "aprovado",
  "recusado",
  "aguardando_escolha_modalidade",
  "aguardando_pagamento",
  "aguardando_assinatura",
  "contrato_assinado",
  "aguardando_compra_aparelho",
  "aparelho_encomendado",
  "aparelho_recebido",
  "aguardando_retirada",
  "aguardando_entrega_usado",
  "venda_concluida",
  "cancelado",
] as const;
export type StatusAtendimento = (typeof STATUS)[number];

export const ROTULO_STATUS: Record<StatusAtendimento, string> = {
  atendimento_iniciado: "Atendimento iniciado",
  cadastro_incompleto: "Cadastro incompleto",
  aguardando_escolha_proposta: "Aguardando escolha da proposta",
  simulacao_concluida: "Simulação concluída",
  aguardando_autorizacao: "Aguardando autorização do cliente",
  analise_em_andamento: "Análise em andamento",
  aprovado: "Aprovado",
  recusado: "Recusado",
  aguardando_escolha_modalidade: "Aguardando escolha da modalidade",
  aguardando_pagamento: "Aguardando pagamento",
  aguardando_assinatura: "Aguardando assinatura",
  contrato_assinado: "Contrato assinado",
  aguardando_compra_aparelho: "Aguardando compra do aparelho",
  aparelho_encomendado: "Aparelho encomendado",
  aparelho_recebido: "Aparelho recebido",
  aguardando_retirada: "Aguardando retirada",
  aguardando_entrega_usado: "Aguardando entrega do usado",
  venda_concluida: "Venda concluída",
  cancelado: "Cancelado",
};

/** Etapas que só existem depois de uma aprovação real (simulação ≠ contratação aprovada). */
const POS_APROVACAO: StatusAtendimento[] = ["aguardando_pagamento", "aguardando_assinatura", "contrato_assinado", "aguardando_compra_aparelho", "aparelho_encomendado", "aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado", "venda_concluida"];

export type ContextoTransicao = {
  aprovado: boolean; // houve aprovação registrada (Parcelex/NeoLoc)
  consentimento: boolean; // cliente autorizou a consulta
  contratoAssinado: boolean;
  primeiraParcelaPendente: boolean; // regra do "somente usado" ainda não paga
  usadoPendente: boolean; // há usado na entrada e ainda não foi conferido/recebido
  aparelhoRecebido: boolean;
};

/**
 * Valida a mudança de status. Devolve o motivo do bloqueio ou null.
 * Garante: análise só com autorização; etapas de contrato só após aprovação;
 * venda concluída só com contrato assinado, aparelho recebido, usado recebido
 * e 1ª parcela paga quando exigida.
 */
export function bloqueioTransicao(de: StatusAtendimento, para: StatusAtendimento, ctx: ContextoTransicao): string | null {
  if (de === para) return "O atendimento já está nesta etapa.";
  if (de === "venda_concluida") return "Venda concluída não muda de etapa.";
  if (de === "cancelado") return "Atendimento cancelado não pode ser reaberto. Inicie uma nova simulação.";
  if (para === "cancelado") return null;
  if (para === "analise_em_andamento" && !ctx.consentimento) return "Falta a autorização do cliente para a consulta de crédito.";
  if (POS_APROVACAO.includes(para) && !ctx.aprovado) return "Esta etapa só existe depois da aprovação registrada.";
  if (para === "venda_concluida") {
    if (!ctx.contratoAssinado) return "Falta o contrato assinado.";
    if (!ctx.aparelhoRecebido) return "O aparelho novo ainda não foi recebido.";
    if (ctx.primeiraParcelaPendente) return "Falta confirmar o pagamento da 1ª parcela (entrada só com usado).";
    if (ctx.usadoPendente) return "Falta conferir e receber o aparelho usado.";
  }
  if (para === "aguardando_retirada" && !ctx.aparelhoRecebido) return "O aparelho novo ainda não foi recebido.";
  return null;
}
