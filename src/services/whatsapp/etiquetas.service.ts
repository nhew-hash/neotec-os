import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Etiquetas do WhatsApp Business (fase 274).
 *
 * O WhatsApp é a fonte: a equipe etiqueta no celular (ou pela tela de
 * Comunicação, que pede para a Bridge aplicar no WhatsApp) e o Neotec OS
 * espelha. Cada etiqueta tem uma tag do CRM gêmea, aplicada no card do
 * cliente; se a etiqueta estiver ligada a uma etapa do funil, o card vai
 * para essa etapa quando a conversa é etiquetada.
 */

import { corEtiqueta, type EtiquetaWhatsapp } from "./etiquetas.cores";
export { corEtiqueta, type EtiquetaWhatsapp };

function tabelaInexistente(msg: string | undefined): boolean {
  return !!msg && /whatsapp_(conversa_)?etiquetas/.test(msg) && /(does not exist|schema cache|not find)/i.test(msg);
}

/** Cria (ou renomeia) a tag do CRM gêmea da etiqueta. */
async function garantirTagCrm(supabase: ReturnType<typeof createAdminClient>, nome: string, cor: number, tagAtualId: string | null): Promise<string | null> {
  if (tagAtualId) {
    await supabase.from("crm_tags").update({ nome, cor: corEtiqueta(cor) }).eq("id", tagAtualId);
    return tagAtualId;
  }
  const { data: existente } = await supabase.from("crm_tags").select("id").eq("nome", nome).maybeSingle();
  if (existente) return existente.id;
  const { data: nova } = await supabase.from("crm_tags").insert({ nome, cor: corEtiqueta(cor) }).select("id").maybeSingle();
  return nova?.id ?? null;
}

/** Etiqueta criada/editada/apagada no WhatsApp (evento `labels.edit` da Bridge). */
export async function registrarEtiqueta(input: { id: string; nome: string; cor: number; apagada: boolean }): Promise<void> {
  const supabase = createAdminClient();
  const { data: atual, error } = await supabase.from("whatsapp_etiquetas").select("id, crm_tag_id").eq("externo_id", input.id).maybeSingle();
  if (error) throw new Error(error.message);

  const nome = input.nome?.trim() || `Etiqueta ${input.id}`;
  const crmTagId = input.apagada ? atual?.crm_tag_id ?? null : await garantirTagCrm(supabase, nome, input.cor ?? 0, atual?.crm_tag_id ?? null);

  if (atual) {
    const { error: e } = await supabase.from("whatsapp_etiquetas")
      .update({ nome, cor: input.cor ?? 0, ativa: !input.apagada, crm_tag_id: crmTagId })
      .eq("id", atual.id);
    if (e) throw new Error(e.message);
  } else if (!input.apagada) {
    const { error: e } = await supabase.from("whatsapp_etiquetas")
      .insert({ externo_id: input.id, nome, cor: input.cor ?? 0, ativa: true, crm_tag_id: crmTagId });
    if (e) throw new Error(e.message);
  }
}

/** Conversa mais recente desse telefone/jid (mesma tolerância do "conversa lida"). */
async function acharConversa(supabase: ReturnType<typeof createAdminClient>, telefone: string, jid?: string | null) {
  const bruto = telefone.replace(/[^\d:]/g, "");
  const semSufixo = bruto.split(":")[0];
  const filtros = [...new Set([bruto, semSufixo])].filter(Boolean).map((t) => `telefone.eq.${t}`);
  if (jid && /^[\w.:@-]+$/.test(jid)) filtros.push(`jid_envio.eq.${jid}`);
  const { data } = await supabase
    .from("whatsapp_conversas")
    .select("id, cliente_id, card_id")
    .or(filtros.join(","))
    .order("ultima_mensagem_em", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** Card do CRM a etiquetar: o da conversa ou, se não houver, o mais recente do cliente. */
async function acharCard(supabase: ReturnType<typeof createAdminClient>, conversa: { card_id: string | null; cliente_id: string | null }): Promise<string | null> {
  if (conversa.card_id) return conversa.card_id;
  if (!conversa.cliente_id) return null;
  const { data } = await supabase.from("crm_cards").select("id").eq("cliente_id", conversa.cliente_id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id ?? null;
}

/**
 * Coloca/tira a etiqueta da conversa no espelho do Neotec OS e reflete no CRM
 * (tag gêmea no card; etapa ligada à etiqueta). Usado tanto pelo evento da
 * Bridge quanto pela tela de Comunicação.
 */
export async function aplicarEtiquetaNoEspelho(input: { conversaId: string; etiqueta: Pick<EtiquetaWhatsapp, "id" | "crm_tag_id" | "crm_etapa_id">; acao: "adicionar" | "remover" }): Promise<void> {
  const supabase = createAdminClient();
  const { data: conversa } = await supabase.from("whatsapp_conversas").select("id, cliente_id, card_id").eq("id", input.conversaId).maybeSingle();
  if (!conversa) return;

  if (input.acao === "adicionar") {
    await supabase.from("whatsapp_conversa_etiquetas").upsert({ conversa_id: conversa.id, etiqueta_id: input.etiqueta.id }, { onConflict: "conversa_id,etiqueta_id", ignoreDuplicates: true });
  } else {
    await supabase.from("whatsapp_conversa_etiquetas").delete().eq("conversa_id", conversa.id).eq("etiqueta_id", input.etiqueta.id);
  }

  const cardId = await acharCard(supabase, conversa);
  if (!cardId) return;
  if (input.etiqueta.crm_tag_id) {
    if (input.acao === "adicionar") {
      await supabase.from("crm_card_tags").upsert({ card_id: cardId, tag_id: input.etiqueta.crm_tag_id }, { onConflict: "card_id,tag_id", ignoreDuplicates: true });
    } else {
      await supabase.from("crm_card_tags").delete().eq("card_id", cardId).eq("tag_id", input.etiqueta.crm_tag_id);
    }
  }
  if (input.acao === "adicionar" && input.etiqueta.crm_etapa_id) {
    await supabase.from("crm_cards").update({ etapa_id: input.etiqueta.crm_etapa_id }).eq("id", cardId);
  }
}

/** Etiqueta colocada/tirada de uma conversa no celular (evento `labels.association` da Bridge). */
export async function registrarEtiquetaConversa(input: { telefone: string; jid?: string | null; etiquetaId: string; acao: "adicionar" | "remover" }): Promise<"ok" | "sem_conversa"> {
  const supabase = createAdminClient();
  let { data: etiqueta } = await supabase.from("whatsapp_etiquetas").select("id, crm_tag_id, crm_etapa_id").eq("externo_id", input.etiquetaId).maybeSingle();
  if (!etiqueta) {
    // Associação chegou antes da etiqueta (ordem da sincronização): cria provisória, o nome vem depois.
    await registrarEtiqueta({ id: input.etiquetaId, nome: `Etiqueta ${input.etiquetaId}`, cor: 0, apagada: false });
    ({ data: etiqueta } = await supabase.from("whatsapp_etiquetas").select("id, crm_tag_id, crm_etapa_id").eq("externo_id", input.etiquetaId).maybeSingle());
  }
  if (!etiqueta) return "sem_conversa";
  const conversa = await acharConversa(supabase, input.telefone, input.jid);
  if (!conversa) return "sem_conversa";
  await aplicarEtiquetaNoEspelho({ conversaId: conversa.id, etiqueta, acao: input.acao });
  return "ok";
}

/** Etiquetas ativas + quais conversas têm cada uma (para a lista da Comunicação). Sem a migração, devolve vazio. */
export async function listarEtiquetasComConversas(): Promise<{ etiquetas: EtiquetaWhatsapp[]; porConversa: Record<string, string[]> }> {
  // Leitura pela sessão do usuário (RLS da loja), não pelo service role.
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const [{ data: etiquetas, error }, { data: vinculos }] = await Promise.all([
    supabase.from("whatsapp_etiquetas").select("id, externo_id, nome, cor, ativa, crm_tag_id, crm_etapa_id").eq("ativa", true).order("nome"),
    supabase.from("whatsapp_conversa_etiquetas").select("conversa_id, etiqueta_id"),
  ]);
  if (error) {
    if (tabelaInexistente(error.message)) return { etiquetas: [], porConversa: {} };
    throw new Error(error.message);
  }
  const porConversa: Record<string, string[]> = {};
  for (const v of vinculos ?? []) (porConversa[v.conversa_id] ??= []).push(v.etiqueta_id);
  return { etiquetas: (etiquetas ?? []) as EtiquetaWhatsapp[], porConversa };
}
