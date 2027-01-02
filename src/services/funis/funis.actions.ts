"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkWhatsappComercial } from "@/config/whatsapp-comercial";
import type { ActionResult } from "@/types";
import { boletoAtendeRequisito, caucaoNaoAlcanca, leadQualificado, mensagemWhatsapp, MENSAGEM_SEM_REQUISITO_BOLETO, normalizarTelefoneBR, NOME_FUNIL, rotuloModeloBoleto, tituloCardCrm, valorCaucao, type RespostasFunil } from "./funis";
import { modeloPlano } from "@/config/boleto";
import { montarPrimeiraMensagemPlano } from "./primeira-mensagem-lead";
import { carregarTabelaPlanoSeguro } from "@/services/loja/plano-mensal.service";
import { leadFunilSchema } from "./funis.schema";
import { instituicaoPorUtm } from "@/config/neotec-empresas";

/** Mesma pessoa reenviando o mesmo funil nesse intervalo atualiza o lead em vez de duplicar. */
const JANELA_REENVIO_MIN = 30;

/** Colunas da Fase 283 — se a migration ainda não rodou no banco, o lead é salvo sem elas (nunca perde o lead). */
const COLUNAS_FASE283 = ["instituicao", "vinculo_instituicao", "meta_campaign_id", "meta_adset_id", "meta_ad_id", "primeira_visita_em", "campanha_origem", "instituicao_origem"];
function semColunasFase283<T extends Record<string, unknown>>(linha: T): T {
  const copia = { ...linha };
  for (const c of COLUNAS_FASE283) delete copia[c];
  return copia;
}
const colunaInexistente = (e: { code?: string } | null) => e?.code === "42703" || e?.code === "PGRST204";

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
  const tabelaPlano = lead.funil === "iphone_boleto" ? await carregarTabelaPlanoSeguro() : [];
  if (lead.funil === "iphone_boleto") {
    const naoAlcanca = caucaoNaoAlcanca(lead.respostas, tabelaPlano);
    if (naoAlcanca) return { success: false, error: naoAlcanca.mensagem.replace(/ Com esse valor você consegue um destes:$/, "") };
    if (!boletoAtendeRequisito(lead.respostas, tabelaPlano)) return { success: false, error: MENSAGEM_SEM_REQUISITO_BOLETO };
  }
  if (lead.funil === "quero_meu_iphone" && lead.respostas.possuiIphone && !lead.respostas.modeloAtual?.trim()) {
    return { success: false, error: "Informe o modelo do iPhone que você possui." };
  }

  const nome = dados.nome.replace(/\s+/g, " ");
  const qualificado = leadQualificado(lead);
  const whatsappUrl = linkWhatsappComercial(mensagemWhatsapp(lead, nome, tabelaPlano));
  const a = dados.atribuicao ?? {};
  // Neotec Empresas: instituição vem SÓ da UTM (último clique; se não houver, do primeiro toque).
  const instituicao = instituicaoPorUtm(a.utmCampaign, a.utmContent) ?? instituicaoPorUtm(a.primeiraUtmCampaign, a.primeiraUtmContent);
  const campanhaOrigem = instituicao ? "neotec_empresas" : (a.utmCampaign ?? null);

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
      instituicao: instituicao?.slug ?? null,
      vinculo_instituicao: instituicao ? (dados.vinculoInstituicao ?? null) : null,
      meta_campaign_id: a.campaignId ?? null,
      meta_adset_id: a.adsetId ?? null,
      meta_ad_id: a.adId ?? null,
      primeira_visita_em: a.primeiraVisitaEm ?? a.capturadaEm ?? null,
      consentimento_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (recente) {
      let { error } = await admin.from("leads_funil").update(linha).eq("id", recente.id);
      if (colunaInexistente(error)) ({ error } = await admin.from("leads_funil").update(semColunasFase283(linha)).eq("id", recente.id));
      if (error) throw new Error(error.message);
      return { success: true, data: { id: recente.id, whatsappUrl, qualificado } };
    }

    const status = qualificado ? "qualificado" : "novo";
    let { data: criado, error } = await admin.from("leads_funil").insert({ ...linha, status }).select("id").single();
    if (colunaInexistente(error)) ({ data: criado, error } = await admin.from("leads_funil").insert({ ...semColunasFase283(linha), status }).select("id").single());
    if (error || !criado) throw new Error(error?.message ?? "lead não criado");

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
        const dadosCard = {
          cliente_id: clienteId,
          etapa_id: etapa.id,
          titulo: instituicao ? `[Neotec Empresas · ${instituicao.nome}] ${tituloCardCrm(lead, nome)}` : tituloCardCrm(lead, nome),
          origem: origemCrm(a.utmSource),
          campanha_origem: campanhaOrigem,
          instituicao_origem: instituicao?.slug ?? null,
          proxima_acao: lead.funil === "iphone_boleto"
            ? "A Aline já chamou no WhatsApp: combinar o dia de vir na loja fechar o plano mensal"
            : "Chamar no WhatsApp e combinar o dia de vir na loja",
        };
        let { data: card, error: eCard } = await admin.from("crm_cards").insert(dadosCard).select("id").maybeSingle();
        if (colunaInexistente(eCard)) ({ data: card } = await admin.from("crm_cards").insert(semColunasFase283(dadosCard)).select("id").maybeSingle());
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
        await enviarTexto(config.whatsapp_notificacao_staff, `🔔 Novo lead — ${NOME_FUNIL[lead.funil]}${qualificado ? " (qualificado)" : ""}\n\n${mensagemWhatsapp(lead, nome, tabelaPlano)}\n\nWhatsApp: ${telefone}${instituicao ? `\nOrigem: anúncio Neotec Empresas · ${instituicao.nome}${dados.vinculoInstituicao ? ` (disse: ${dados.vinculoInstituicao})` : ""}` : a.utmCampaign ? `\nCampanha: ${a.utmCampaign}` : ""}`);
      }
    } catch (err) {
      console.error("[funis] Falha ao avisar a equipe sobre o lead:", err);
    }

    // Plano mensal: a Aline chama a pessoa no WhatsApp na hora, no número que ela digitou
    // (regra do dono, 02/01/2027). Nunca bloqueia o lead; as travas ficam no serviço.
    if (lead.funil === "iphone_boleto") {
      try {
        const r = lead.respostas;
        const texto = montarPrimeiraMensagemPlano({
          nome,
          modelo: modeloPlano(tabelaPlano, r.modeloDesejado),
          rotuloModelo: rotuloModeloBoleto(r.modeloDesejado),
          caucao: valorCaucao(r.entrada),
          temUsado: r.temUsado,
        });
        const { enviarPrimeiraMensagemLead } = await import("./primeira-mensagem-lead.service");
        await enviarPrimeiraMensagemLead(telefone, texto);
      } catch (err) {
        console.error("[funis] Falha ao chamar o lead no WhatsApp:", err);
      }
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
        customData: { content_name: NOME_FUNIL[lead.funil], lead_qualificado: qualificado, ...(instituicao ? { campanha: "neotec_empresas", origem_anuncio: instituicao.slug } : {}) },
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
