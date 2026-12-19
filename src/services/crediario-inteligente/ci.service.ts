import "server-only";
import { createClient } from "@/lib/supabase/server";
import { calcularRecuperacao, type AparelhoCatalogo, type CondicaoComercial, type StatusAtendimento } from "./regras";

/**
 * Leituras do Crediário Inteligente (sempre com a sessão de quem está logado:
 * a RLS decide o que cada cargo vê — vendedor só os próprios atendimentos,
 * custos e financeiro só a gestão).
 */

export type AtendimentoResumo = {
  id: string;
  numero: number;
  status: StatusAtendimento;
  modalidade: "neoloc" | "parcelex" | null;
  aparelho_descricao: string | null;
  entrada_dinheiro: number;
  usado_valor: number;
  capacidade_mensal: number | null;
  aparelho_situacao: string | null;
  previsao_chegada: string | null;
  fornecedor: string | null;
  contrato_status: string;
  updated_at: string;
  created_at: string;
  vendedor_id: string;
  cliente: { id: string; nome: string; whatsapp: string | null } | null;
  vendedor: { nome: string } | null;
};

const CAMPOS_RESUMO = "id, numero, status, modalidade, aparelho_descricao, entrada_dinheiro, usado_valor, capacidade_mensal, aparelho_situacao, previsao_chegada, fornecedor, contrato_status, updated_at, created_at, vendedor_id, cliente:clientes(id, nome, whatsapp), vendedor:usuarios!ci_atendimentos_vendedor_id_fkey(nome)";

export async function listarAtendimentos(filtro: { status?: StatusAtendimento[]; limite?: number } = {}): Promise<AtendimentoResumo[]> {
  const supabase = await createClient();
  let q = supabase.from("ci_atendimentos").select(CAMPOS_RESUMO).order("updated_at", { ascending: false }).limit(filtro.limite ?? 200);
  if (filtro.status?.length) q = q.in("status", filtro.status);
  const { data, error } = await q;
  if (error) throw new Error(`Não foi possível carregar os atendimentos: ${error.message}`);
  return (data ?? []) as unknown as AtendimentoResumo[];
}

export async function obterAtendimento(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ci_atendimentos")
    .select("*, cliente:clientes(id, nome, whatsapp, cpf, cep, numero, endereco, profissao, renda_declarada), vendedor:usuarios!ci_atendimentos_vendedor_id_fkey(nome)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Não foi possível carregar o atendimento: ${error.message}`);
  if (!data) return null;
  const { data: eventos, error: erroEv } = await supabase
    .from("ci_eventos").select("id, tipo, status_de, status_para, descricao, criado_em, usuario:usuarios(nome)")
    .eq("atendimento_id", id).order("criado_em", { ascending: true });
  if (erroEv) throw new Error(`Não foi possível carregar a linha do tempo: ${erroEv.message}`);
  return { atendimento: data as Record<string, unknown> & { id: string; status: StatusAtendimento }, eventos: (eventos ?? []) as unknown as { id: number; tipo: string; status_de: string | null; status_para: string | null; descricao: string; criado_em: string; usuario: { nome: string } | null }[] };
}

export async function carregarCatalogo(): Promise<{ aparelhos: (AparelhoCatalogo & { garantia: string | null; observacoes: string | null; precoVenda: number | null })[]; condicoes: CondicaoComercial[] }> {
  const supabase = await createClient();
  const [ap, co] = await Promise.all([
    supabase.from("ci_aparelhos").select("id, tipo, modelo, armazenamento, cor, condicao, disponibilidade, prazo_reposicao_dias, ativo, garantia, observacoes, preco_venda").order("modelo"),
    supabase.from("ci_condicoes").select("id, modelo, modalidade, entrada, parcelas, valor_parcela, ativo").eq("ativo", true),
  ]);
  if (ap.error) throw new Error(`Não foi possível carregar os aparelhos: ${ap.error.message}`);
  if (co.error) throw new Error(`Não foi possível carregar a tabela comercial: ${co.error.message}`);
  return {
    aparelhos: (ap.data ?? []).map((a) => ({
      id: a.id, tipo: a.tipo, modelo: a.modelo, armazenamento: a.armazenamento, cor: a.cor, condicao: a.condicao,
      disponibilidade: a.disponibilidade, prazoReposicaoDias: a.prazo_reposicao_dias, ativo: a.ativo,
      garantia: a.garantia, observacoes: a.observacoes, precoVenda: a.preco_venda != null ? Number(a.preco_venda) : null,
    })),
    condicoes: (co.data ?? []).map((c) => ({ id: c.id, modelo: c.modelo, modalidade: c.modalidade, entrada: Number(c.entrada), parcelas: c.parcelas, valorParcela: Number(c.valor_parcela), ativo: c.ativo })),
  };
}

/** Custos (só gestão: para o vendedor a RLS devolve vazio). */
export async function carregarCustos(): Promise<Map<string, { min: number | null; max: number | null; fornecedor: string | null; dataCotacao: string | null; observacao: string | null }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("ci_aparelhos_custos").select("aparelho_id, custo_min, custo_max, fornecedor, data_cotacao, observacao");
  if (error) throw new Error(`Não foi possível carregar os custos: ${error.message}`);
  return new Map((data ?? []).map((c) => [c.aparelho_id, { min: c.custo_min != null ? Number(c.custo_min) : null, max: c.custo_max != null ? Number(c.custo_max) : null, fornecedor: c.fornecedor, dataCotacao: c.data_cotacao, observacao: c.observacao }]));
}

export type LinhaFinanceira = {
  atendimento: AtendimentoResumo;
  custo: number | null;
  recebimentos: { id: string; natureza: string; valor_bruto: number; taxa: number; previsto_para: string | null; confirmado: boolean; confirmado_em: string | null; observacao: string | null }[];
  recuperacao: ReturnType<typeof calcularRecuperacao> | null;
};

/** Financeiro por contratação (só gestão). */
export async function carregarFinanceiro(atendimentoIds?: string[]): Promise<Map<string, Omit<LinhaFinanceira, "atendimento">>> {
  const supabase = await createClient();
  let fq = supabase.from("ci_financeiro").select("atendimento_id, custo_real");
  let rq = supabase.from("ci_recebimentos").select("id, atendimento_id, natureza, valor_bruto, taxa, previsto_para, confirmado, confirmado_em, observacao").order("criado_em");
  if (atendimentoIds) { fq = fq.in("atendimento_id", atendimentoIds); rq = rq.in("atendimento_id", atendimentoIds); }
  const [f, r] = await Promise.all([fq, rq]);
  if (f.error) throw new Error(`Não foi possível carregar o financeiro: ${f.error.message}`);
  if (r.error) throw new Error(`Não foi possível carregar os recebimentos: ${r.error.message}`);
  const mapa = new Map<string, Omit<LinhaFinanceira, "atendimento">>();
  const garantir = (id: string) => { if (!mapa.has(id)) mapa.set(id, { custo: null, recebimentos: [], recuperacao: null }); return mapa.get(id)!; };
  for (const x of f.data ?? []) garantir(x.atendimento_id).custo = x.custo_real != null ? Number(x.custo_real) : null;
  for (const x of r.data ?? []) garantir(x.atendimento_id).recebimentos.push({ ...x, valor_bruto: Number(x.valor_bruto), taxa: Number(x.taxa) });
  for (const linha of mapa.values()) {
    if (linha.custo != null) {
      linha.recuperacao = calcularRecuperacao(linha.custo, linha.recebimentos.map((rc) => ({ natureza: rc.natureza as never, valorBruto: rc.valor_bruto, taxa: rc.taxa, confirmado: rc.confirmado })));
    }
  }
  return mapa;
}

export type Indicadores = {
  simulacoesMes: number;
  emAnalise: number;
  aprovacoes: number;
  contratosAssinados: number;
  vendasConcluidas: number;
  aguardandoChegada: number;
  // Só gestão (null para o vendedor)
  capitalInvestido: number | null;
  capitalRecuperado: number | null;
  antecipadoLiquido: number | null;
  aReceber: number | null;
};

const ENCOMENDA: StatusAtendimento[] = ["aguardando_compra_aparelho", "aparelho_encomendado"];
const CONTRATADOS: StatusAtendimento[] = ["contrato_assinado", "aguardando_compra_aparelho", "aparelho_encomendado", "aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado", "venda_concluida"];

export async function calcularIndicadores(ehGestao: boolean): Promise<Indicadores> {
  const supabase = await createClient();
  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);
  const { data, error } = await supabase.from("ci_atendimentos").select("id, status, created_at, parcelex_resultado, neoloc_resultado, contrato_status");
  if (error) throw new Error(`Não foi possível calcular os indicadores: ${error.message}`);
  const linhas = data ?? [];
  const ind: Indicadores = {
    simulacoesMes: linhas.filter((l) => new Date(l.created_at) >= inicioMes).length,
    emAnalise: linhas.filter((l) => l.status === "analise_em_andamento" || l.status === "aguardando_autorizacao").length,
    aprovacoes: linhas.filter((l) => l.parcelex_resultado === "aprovado" || l.neoloc_resultado === "aprovado").length,
    contratosAssinados: linhas.filter((l) => l.contrato_status === "assinado").length,
    vendasConcluidas: linhas.filter((l) => l.status === "venda_concluida").length,
    aguardandoChegada: linhas.filter((l) => ENCOMENDA.includes(l.status as StatusAtendimento)).length,
    capitalInvestido: null, capitalRecuperado: null, antecipadoLiquido: null, aReceber: null,
  };
  if (ehGestao) {
    const contratados = linhas.filter((l) => CONTRATADOS.includes(l.status as StatusAtendimento)).map((l) => l.id);
    const fin = await carregarFinanceiro();
    let investido = 0, recuperado = 0, antecipado = 0, aReceber = 0;
    for (const [id, f] of fin) {
      if (contratados.includes(id) && f.custo != null) investido += f.custo;
      for (const r of f.recebimentos) {
        const liquido = Math.max(0, r.valor_bruto - r.taxa);
        if (r.confirmado) { recuperado += liquido; if (r.natureza === "antecipacao") antecipado += liquido; }
        else aReceber += liquido;
      }
    }
    Object.assign(ind, { capitalInvestido: investido, capitalRecuperado: recuperado, antecipadoLiquido: antecipado, aReceber });
  }
  return ind;
}
