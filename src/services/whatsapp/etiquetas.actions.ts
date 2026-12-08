"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { aplicarEtiquetaNoEspelho } from "./etiquetas.service";
import { getActiveProvider } from "./providers/provider-resolver";
import type { ActionResult } from "@/types";

/**
 * Coloca/tira uma etiqueta da conversa pela tela de Comunicação: primeiro no
 * WhatsApp (via Bridge), para o celular da loja ficar igual; depois no espelho
 * do Neotec OS e no CRM. Se o WhatsApp recusar, nada muda aqui.
 */
export async function alterarEtiquetaConversaAction(conversaId: string, etiquetaId: string, acao: "adicionar" | "remover"): Promise<ActionResult> {
  const auth = await exigirCargo(["admin", "gerente", "vendedor"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    const supabase = await createClient();
    const [{ data: conversa }, { data: etiqueta }] = await Promise.all([
      supabase.from("whatsapp_conversas").select("id, telefone, jid_envio").eq("id", conversaId).maybeSingle(),
      supabase.from("whatsapp_etiquetas").select("id, externo_id, crm_tag_id, crm_etapa_id").eq("id", etiquetaId).maybeSingle(),
    ]);
    if (!conversa || !etiqueta) return { success: false, error: "Conversa ou etiqueta não encontrada" };

    const provider = await getActiveProvider();
    if (!provider.alterarEtiquetaConversa) return { success: false, error: "Etiquetas só funcionam com o WhatsApp Web (Business) conectado" };
    const r = await provider.alterarEtiquetaConversa({ telefone: conversa.telefone, jid: conversa.jid_envio, etiquetaExternaId: etiqueta.externo_id, acao });
    if (!r.ok) return { success: false, error: r.motivo ?? "O WhatsApp não aceitou a etiqueta" };

    await aplicarEtiquetaNoEspelho({ conversaId, etiqueta, acao });
    revalidatePath("/comunicacao", "layout");
    revalidatePath("/crm");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao alterar etiqueta" };
  }
}

/** Liga a etiqueta a uma etapa do funil do CRM (ou desliga, com null). */
export async function definirEtapaDaEtiquetaAction(etiquetaId: string, etapaId: string | null): Promise<ActionResult> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const supabase = await createClient();
  const { error } = await supabase.from("whatsapp_etiquetas").update({ crm_etapa_id: etapaId }).eq("id", etiquetaId);
  if (error) return { success: false, error: error.message };
  revalidatePath("/configuracoes/etiquetas-whatsapp");
  return { success: true, data: undefined };
}

/** Pede ao WhatsApp para reenviar todas as etiquetas (as antigas não chegam sozinhas numa sessão já pareada). */
export async function sincronizarEtiquetasAction(): Promise<ActionResult> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const provider = await getActiveProvider();
  if (!provider.sincronizarEtiquetas) return { success: false, error: "Etiquetas só funcionam com o WhatsApp Web (Business) conectado" };
  const r = await provider.sincronizarEtiquetas();
  if (!r.ok) return { success: false, error: r.motivo ?? "Falha ao sincronizar" };
  return { success: true, data: undefined };
}
