"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkWhatsappComercial } from "@/config/whatsapp-comercial";
import type { ActionResult } from "@/types";
import { boletoAtendeRequisito, leadQualificado, mensagemWhatsapp, MENSAGEM_SEM_REQUISITO_BOLETO, normalizarTelefoneBR, NOME_FUNIL, tituloCardCrm, type RespostasFunil } from "./funis";
import { leadFunilSchema } from "./funis.schema";

/** Mesma pessoa reenviando o mesmo funil nesse intervalo atualiza o lead em vez de duplicar. */
const JANELA_REENVIO_MIN = 30;

function origemCrm(utmSource: string | null | undefined): "instagram" | "outros" {
  const s = (utmSource ?? "").toLowerCase();
  return /insta|ig|facebook|fb|meta/.test(s) ? "instagram" : "outros";
}

/**
 * Recebe o formulário de um funil público (sem login). Valida tudo de novo
 * no servidor (inclusive a regra dos R$ 600), grava o lead, cria/reaproveita
 * o cliente e o card na etapa "Lead" do CRM, avisa a equipe e manda o Lead
 * pra Conversions API (mesmo event_id do Pixel). Nunca aprova nada.
 */
export async function enviarLeadFunilAction(input: unknown): Promise<ActionResult<{ id: string; whatsappUrl: string; qualificado: boolean }>> {
  const parsed = leadFunilSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0]?.message ?? "Dados inválidos" };
  const dados = parsed.data;

  const telefone = normalizarTelefoneBR(dados.whatsapp);
  if (!telefone) return { success: false, error: "WhatsApp inválido. Use DDD + número, ex.: (34) 99999-9999." };

  const lead = { funil: dados.funil, respostas: dados.respostas } as RespostasFunil;
  if (lead.funil === "iphone_boleto" && !boletoAtendeRequisito(lead.respostas)) {
    return { success: false, error: MENSAGEM_SEM_REQUISITO_BOLETO };
  }
  if (lead.funil === "quero_meu_iphone" && lead.respostas.possuiIphone && !lead.respostas.modeloAtual?.trim()) {
    return { success: false, error: "Informe o modelo do iPhone que você possui." };
  }

  const nome = dados.nome.replace(/\s+/g, " ");
  const qualificado = leadQualificado(lead);
  const whatsappUrl = linkWhatsappComercial(mensagemWhatsapp(lead, nome));
  const a = dados.atribuicao ?? {};

  try {
    const admin = createAdminClient();

    // Reenvio (duplo clique, voltou e mandou de novo): atualiza o mesmo lead.
    const desde = new Date(Date.now() - JANELA_REENVIO_MIN * 60_000).toISOString();
    const { data: recente } = await admin.from("leads_funil").select("id, cliente_id, crm_card_id").eq("telefone", telefone).eq("funil", dados.funil).gte("created_at", desde).order("created_at", { ascending: false }).limit(1).maybeSingle();

    const linha = {
      funil: dados.funil,
      nome,
      telefone,
      respostas: dados.respostas,
      qualificado,
      utm_source: a.utmSource ?? null,
      utm_medium: a.utmMedium ?? null,
      utm_campaign: a.utmCampaign ?? null,
      utm_content: a.utmContent ?? null,
      utm_term: a.utmTerm ?? null,
      fbclid: a.fbclid ?? null,
      pagina: a.pagina ?? null,
      sessao_uid: a.sessaoUid ?? null,
      consentimento_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (recente) {
      const { error } = await admin.from("leads_funil").update(linha).eq("id", recente.id);
      if (error) throw new Error(error.message);
      return { success: true, data: { id: recente.id, whatsappUrl, qualificado } };
    }

    const { data: criado, error } = await admin.from("leads_funil").insert({ ...linha, status: qualificado ? "qualificado" : "novo" }).select("id").single();
    if (error) throw new Error(error.message);

    // CRM: cliente pelo telefone (mesmo formato de clientes.whatsapp) + card na etapa "Lead".
    // Falha aqui não perde o lead — ele já está salvo e aparece na tela de leads.
    try {
      let clienteId: string | null = null;
      const { data: existente } = await admin.from("clientes").select("id").eq("whatsapp", telefone).limit(1).maybeSingle();
      if (existente) clienteId = existente.id;
      else {
        const { data: novo, error: e } = await admin.from("clientes").insert({ nome, whatsapp: telefone }).select("id").maybeSingle();
        if (e?.code === "23505") clienteId = (await admin.from("clientes").select("id").eq("whatsapp", telefone).limit(1).maybeSingle()).data?.id ?? null;
        else clienteId = novo?.id ?? null;
      }
      const { data: etapa } = await admin.from("crm_etapas").select("id").eq("ativa", true).order("ordem").limit(1).maybeSingle();
      let cardId: string | null = null;
      if (clienteId && etapa) {
        const { data: card } = await admin.from("crm_cards").insert({
          cliente_id: clienteId,
          etapa_id: etapa.id,
          titulo: tituloCardCrm(lead, nome),
          origem: origemCrm(a.utmSource),
          proxima_acao: "Chamar no WhatsApp e agendar a visita presencial",
        }).select("id").maybeSingle();
        cardId = card?.id ?? null;
      }
      await admin.from("leads_funil").update({ cliente_id: clienteId, crm_card_id: cardId }).eq("id", criado.id);
    } catch (err) {
      console.error("[funis] Lead salvo, mas falhou ao criar cliente/card no CRM:", err);
    }

    // Aviso pra equipe no WhatsApp (mesmo número de notificação da loja). Nunca bloqueia o lead.
    try {
      const { data: config } = await admin.from("configuracoes_precificacao").select("whatsapp_notificacao_staff").limit(1).maybeSingle();
      if (config?.whatsapp_notificacao_staff) {
        const { enviarTexto } = await import("@/services/whatsapp/whatsapp.api");
        await enviarTexto(config.whatsapp_notificacao_staff, `🔔 Novo lead — ${NOME_FUNIL[lead.funil]}${qualificado ? " (qualificado)" : ""}\n\n${mensagemWhatsapp(lead, nome)}\n\nWhatsApp: ${telefone}${a.utmCampaign ? `\nCampanha: ${a.utmCampaign}` : ""}`);
      }
    } catch (err) {
      console.error("[funis] Falha ao avisar a equipe sobre o lead:", err);
    }

    // Conversions API (servidor; token nunca vai pro navegador). Mesmo event_id do Pixel.
    try {
      const h = await headers();
      const { enviarEventoMetaCapi } = await import("@/services/integracoes/meta-capi.service");
      const host = h.get("x-forwarded-host") ?? h.get("host") ?? "neotecbrasil.com";
      await enviarEventoMetaCapi({
        eventName: "Lead",
        eventId: dados.eventId,
        eventSourceUrl: `https://${host}${a.pagina ?? ""}`,
        userData: {
          telefone: `55${telefone}`,
          clientIpAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
          clientUserAgent: h.get("user-agent"),
          fbc: a.fbc ?? null,
          fbp: a.fbp ?? null,
        },
        customData: { content_name: NOME_FUNIL[lead.funil], lead_qualificado: qualificado },
      });
    } catch (err) {
      console.error("[funis] Falha ao enviar Lead pra CAPI:", err);
    }

    return { success: true, data: { id: criado.id, whatsappUrl, qualificado } };
  } catch (err) {
    console.error("[funis] Falha ao gravar lead:", err);
    // Mesmo sem gravar, a pessoa ainda consegue falar com a loja pelo WhatsApp.
    return { success: false, error: "Não conseguimos registrar agora. Toque no botão do WhatsApp para falar com a gente." };
  }
}
