import { createAdminClient } from "@/lib/supabase/admin";

/** Venda conta para o lead se acontecer até este número de dias depois do cadastro no funil. */
export const JANELA_VENDA_DIAS = 90;

/**
 * Fase 283 — quando o PDV conclui uma venda para um cliente que veio de um
 * funil (ex.: anúncio NEOTEC EMPRESAS), liga a venda ao lead mais recente
 * desse cliente (status "venda", venda_id) e manda Purchase pra Conversions
 * API (só servidor, ação "physical_store"; sem par no navegador, então não
 * há duplicidade). Nunca lança erro: a venda já foi registrada.
 */
export async function vincularVendaAoLeadFunil(input: { vendaId: string; clienteId: string | null; valor: number }): Promise<void> {
  if (!input.clienteId) return;
  try {
    const admin = createAdminClient();
    const desde = new Date(Date.now() - JANELA_VENDA_DIAS * 86_400_000).toISOString();
    const { data: lead } = await admin
      .from("leads_funil")
      .select("id, telefone, instituicao, utm_campaign, utm_source, fbclid, venda_id")
      .eq("cliente_id", input.clienteId)
      .is("venda_id", null)
      .gte("created_at", desde)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!lead) return;

    const agora = new Date().toISOString();
    const { error } = await admin.from("leads_funil").update({ status: "venda", venda_id: input.vendaId, venda_em: agora, updated_at: agora }).eq("id", lead.id);
    if (error) {
      // Banco sem a migração fase283 (sem venda_id): ao menos marca o status.
      await admin.from("leads_funil").update({ status: "venda", updated_at: agora }).eq("id", lead.id);
    }

    const veioDoMeta = Boolean(lead.fbclid) || /meta|facebook|instagram|fb|ig/i.test(lead.utm_source ?? "");
    if (!veioDoMeta) return;
    const { enviarEventoMetaCapi } = await import("@/services/integracoes/meta-capi.service");
    await enviarEventoMetaCapi({
      eventName: "Purchase",
      eventId: `venda-${input.vendaId}`,
      eventSourceUrl: "https://neotecbrasil.com/quero-meu-iphone",
      actionSource: "physical_store",
      userData: { telefone: `55${lead.telefone}` },
      customData: {
        value: Math.round(input.valor * 100) / 100,
        currency: "BRL",
        order_id: input.vendaId,
        ...(lead.instituicao ? { campanha: lead.utm_campaign, origem_anuncio: lead.instituicao } : {}),
      },
    });
  } catch (err) {
    console.error("[funis] Falha ao ligar a venda ao lead do funil:", err);
  }
}
