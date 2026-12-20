import { INSTITUICOES_NEOTEC_EMPRESAS, instituicaoPorNomeMeta, instituicaoPorSlug } from "@/config/neotec-empresas";
import type { InsightMeta } from "@/services/integracoes/meta-ads-insights.service";

/** Funções puras do painel NEOTEC EMPRESAS (testáveis sem banco). */

export interface LinhaPainel {
  slug: string;
  nome: string;
  ordem: number;
  investimento: number | null;
  impressoes: number | null;
  alcance: number | null;
  cliques: number | null;
  visitas: number;
  cadastrosIniciados: number;
  cadastrosConcluidos: number;
  conversas: number;
  negociacoes: number;
  vendas: number;
  faturamento: number;
  custoPorInteressado: number | null;
  custoPorVenda: number | null;
  taxaConversao: number | null;
}

export interface EntradaPainel {
  meta: InsightMeta[] | null;
  sessoes: { sessao_uid: string; utm_content: string | null }[];
  eventos: { sessao_uid: string; tipo: string }[];
  leads: { instituicao: string | null; status: string; venda_id: string | null }[];
  vendas: { id: string; valor_total: number }[];
  filtroInstituicao?: string | null;
}

const NEGOCIACAO = new Set(["visita_agendada", "compareceu", "negociacao", "venda"]);
const div = (a: number, b: number) => (b > 0 ? a / b : null);

export function montarLinhasPainel(e: EntradaPainel): { linhas: LinhaPainel[]; total: LinhaPainel } {
  const instituicoes = INSTITUICOES_NEOTEC_EMPRESAS.filter((i) => !e.filtroInstituicao || i.slug === e.filtroInstituicao);
  const sessaoInst = new Map<string, string>();
  for (const s of e.sessoes) {
    const inst = instituicaoPorSlug(s.utm_content);
    if (inst) sessaoInst.set(s.sessao_uid, inst.slug);
  }
  const valorVenda = new Map(e.vendas.map((v) => [v.id, Number(v.valor_total) || 0]));

  const linhas = instituicoes.map((inst): LinhaPainel => {
    const meta = e.meta?.filter((m) => (instituicaoPorNomeMeta(m.adName) ?? instituicaoPorNomeMeta(m.adsetName))?.slug === inst.slug) ?? null;
    const soma = (k: keyof InsightMeta) => (meta ? meta.reduce((s, m) => s + (m[k] as number), 0) : null);
    const sessoes = [...sessaoInst.entries()].filter(([, slug]) => slug === inst.slug).map(([uid]) => uid);
    const setSessoes = new Set(sessoes);
    const sessoesCom = (tipo: string) => new Set(e.eventos.filter((ev) => ev.tipo === tipo && setSessoes.has(ev.sessao_uid)).map((ev) => ev.sessao_uid)).size;
    const leads = e.leads.filter((l) => instituicaoPorSlug(l.instituicao)?.slug === inst.slug);
    const vendasIds = leads.map((l) => l.venda_id).filter((v): v is string => !!v);
    const investimento = soma("gasto");
    const concluidos = leads.length;
    const vendas = vendasIds.length;
    return {
      slug: inst.slug, nome: inst.nome, ordem: inst.ordem,
      investimento, impressoes: soma("impressoes"), alcance: soma("alcance"), cliques: soma("cliquesLink"),
      visitas: sessoes.length,
      cadastrosIniciados: sessoesCom("funil_inicio"),
      cadastrosConcluidos: concluidos,
      conversas: sessoesCom("contact"),
      negociacoes: leads.filter((l) => NEGOCIACAO.has(l.status)).length,
      vendas,
      faturamento: vendasIds.reduce((s, id) => s + (valorVenda.get(id) ?? 0), 0),
      custoPorInteressado: investimento == null ? null : div(investimento, concluidos),
      custoPorVenda: investimento == null ? null : div(investimento, vendas),
      taxaConversao: div(vendas, concluidos),
    };
  });

  const somar = (k: keyof LinhaPainel) => linhas.reduce((s, l) => s + ((l[k] as number | null) ?? 0), 0);
  const temMeta = e.meta != null;
  const investimento = temMeta ? somar("investimento") : null;
  const concluidos = somar("cadastrosConcluidos");
  const vendas = somar("vendas");
  const total: LinhaPainel = {
    slug: "total", nome: "Total", ordem: 0,
    investimento, impressoes: temMeta ? somar("impressoes") : null, alcance: null, cliques: temMeta ? somar("cliques") : null,
    visitas: somar("visitas"), cadastrosIniciados: somar("cadastrosIniciados"), cadastrosConcluidos: concluidos, conversas: somar("conversas"),
    negociacoes: somar("negociacoes"), vendas, faturamento: somar("faturamento"),
    custoPorInteressado: investimento == null ? null : div(investimento, concluidos),
    custoPorVenda: investimento == null ? null : div(investimento, vendas),
    taxaConversao: div(vendas, concluidos),
  };
  return { linhas, total };
}

/** Período no fuso de Araguari (UTC-3) → limites ISO. */
export function limitesPeriodo(de: string, ate: string): { inicio: string; fim: string } {
  return { inicio: new Date(`${de}T00:00:00-03:00`).toISOString(), fim: new Date(`${ate}T23:59:59.999-03:00`).toISOString() };
}
