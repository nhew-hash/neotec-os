import { createAdminClient } from "@/lib/supabase/admin";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { CAMPANHA_NEOTEC_EMPRESAS, instituicaoPorSlug } from "@/config/neotec-empresas";
import { obterInsightsCampanha } from "@/services/integracoes/meta-ads-insights.service";
import { limitesPeriodo, montarLinhasPainel, type LinhaPainel } from "./neotec-empresas.painel";

/** Nome da campanha no Meta (o painel filtra por "NEOTEC | EMPRESAS"). */
export const NOME_CAMPANHA_META = "NEOTEC | EMPRESAS | ARAGUARI | AQUISIÇÃO IPHONE";

export interface LeadPainel {
  id: string;
  nome: string;
  telefone: string;
  instituicao: string;
  vinculo: string | null;
  produto: string | null;
  status: string;
  responsavel: string | null;
  criadoEm: string;
  primeiraVisitaEm: string | null;
  vendaId: string | null;
}

export interface PainelNeotecEmpresas {
  linhas: LinhaPainel[];
  total: LinhaPainel;
  leads: LeadPainel[];
  meta: { configurado: boolean; erro?: string; motivo?: string; alcanceCampanha: number | null };
}

async function emLotes<T>(ids: string[], fn: (lote: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 200) out.push(...(await fn(ids.slice(i, i + 200))));
  return out;
}

export async function obterPainelNeotecEmpresas(filtro: { de: string; ate: string; instituicao?: string | null }): Promise<PainelNeotecEmpresas> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) throw new Error(auth.erro);
  const admin = createAdminClient();
  const { inicio, fim } = limitesPeriodo(filtro.de, filtro.ate);
  const inst = instituicaoPorSlug(filtro.instituicao);

  const [insights, sessoesRes, leadsRes] = await Promise.all([
    obterInsightsCampanha({ nomeCampanhaContem: "NEOTEC | EMPRESAS", de: filtro.de, ate: filtro.ate }),
    admin.from("loja_sessoes").select("sessao_uid, utm_content").eq("utm_campaign", CAMPANHA_NEOTEC_EMPRESAS).gte("criado_em", inicio).lte("criado_em", fim).limit(10000),
    admin.from("leads_funil")
      .select("id, nome, telefone, instituicao, vinculo_instituicao, respostas, status, venda_id, created_at, primeira_visita_em, responsavel:usuarios!leads_funil_responsavel_id_fkey(nome)")
      .not("instituicao", "is", null).gte("created_at", inicio).lte("created_at", fim).order("created_at", { ascending: false }).limit(2000),
  ]);
  if (leadsRes.error) throw new Error(`Não foi possível carregar os leads: ${leadsRes.error.message}`);

  const sessoes = sessoesRes.data ?? [];
  const eventos = await emLotes(sessoes.map((s) => s.sessao_uid), async (lote) => {
    const { data } = await admin.from("loja_eventos").select("sessao_uid, tipo").in("sessao_uid", lote).in("tipo", ["funil_inicio", "contact"]).gte("criado_em", inicio).lte("criado_em", fim);
    return (data ?? []) as { sessao_uid: string; tipo: string }[];
  });
  type LinhaLead = { id: string; nome: string; telefone: string; instituicao: string; vinculo_instituicao: string | null; respostas: Record<string, unknown> | null; status: string; venda_id: string | null; created_at: string; primeira_visita_em: string | null; responsavel: { nome: string } | { nome: string }[] | null };
  const leadsBrutos = (leadsRes.data ?? []) as unknown as LinhaLead[];
  const vendaIds = leadsBrutos.map((l) => l.venda_id).filter((v): v is string => !!v);
  const vendas = await emLotes(vendaIds, async (lote) => {
    const { data } = await admin.from("vendas").select("id, valor_total").in("id", lote).eq("status", "concluida");
    return (data ?? []) as { id: string; valor_total: number }[];
  });

  const { linhas, total } = montarLinhasPainel({
    meta: insights.configurado && !insights.erro ? insights.porConjunto : null,
    sessoes, eventos, leads: leadsBrutos, vendas, filtroInstituicao: inst?.slug ?? null,
  });

  const leads: LeadPainel[] = leadsBrutos
    .filter((l) => !inst || instituicaoPorSlug(l.instituicao)?.slug === inst.slug)
    .map((l) => ({
      id: l.id, nome: l.nome, telefone: l.telefone, instituicao: instituicaoPorSlug(l.instituicao)?.nome ?? l.instituicao,
      vinculo: l.vinculo_instituicao, produto: typeof l.respostas?.modeloDesejado === "string" ? (l.respostas.modeloDesejado as string) : null,
      status: l.status, responsavel: Array.isArray(l.responsavel) ? l.responsavel[0]?.nome ?? null : l.responsavel?.nome ?? null,
      criadoEm: l.created_at, primeiraVisitaEm: l.primeira_visita_em, vendaId: l.venda_id,
    }));

  return {
    linhas, total, leads,
    meta: insights.configurado
      ? { configurado: true, erro: insights.erro, alcanceCampanha: insights.alcanceCampanha }
      : { configurado: false, motivo: insights.motivo, alcanceCampanha: null },
  };
}
