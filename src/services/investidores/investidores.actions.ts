"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { investidorSchema, movimentoInvestidorSchema, vendaInvestidorSchema } from "./investidores.schema";
import { criarInvestidor, registrarMovimentoInvestidor, vincularAparelhoAoInvestidor, registrarVendaInvestidor, excluirVendaInvestidor } from "./investidores.service";
import type { ActionResult, Investidor } from "@/types";

export async function criarInvestidorAction(formData: FormData): Promise<ActionResult<Investidor>> {
  const parsed = investidorSchema.safeParse({
    nome: String(formData.get("nome") ?? ""),
    telefone: String(formData.get("telefone") ?? ""),
    observacoes: String(formData.get("observacoes") ?? ""),
  });
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };

  try {
    const investidor = await criarInvestidor(parsed.data);
    revalidatePath("/investidores");
    return { success: true, data: investidor };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao criar investidor" };
  }
}

export async function registrarMovimentoInvestidorAction(formData: FormData): Promise<ActionResult> {
  const parsed = movimentoInvestidorSchema.safeParse({
    investidor_id: String(formData.get("investidor_id") ?? ""),
    tipo: String(formData.get("tipo") ?? ""),
    valor: String(formData.get("valor") ?? ""),
    observacao: String(formData.get("observacao") ?? ""),
    data: String(formData.get("data") ?? ""),
  });
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Sessão expirada" };

    await registrarMovimentoInvestidor({ ...parsed.data, usuario_id: user.id });
    revalidatePath(`/investidores/${parsed.data.investidor_id}`);
    revalidatePath("/investidor");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao registrar movimento" };
  }
}

export async function vincularAparelhoAction(formData: FormData): Promise<ActionResult> {
  const investidorId = String(formData.get("investidor_id") ?? "");
  const aparelhoId = String(formData.get("aparelho_id") ?? "");
  if (!aparelhoId) return { success: false, error: "Selecione um aparelho" };

  try {
    await vincularAparelhoAoInvestidor(aparelhoId, investidorId);
    revalidatePath(`/investidores/${investidorId}`);
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao vincular aparelho" };
  }
}

const numeroOpcional = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  return t === "" ? undefined : t;
};

export async function registrarVendaInvestidorAction(formData: FormData): Promise<ActionResult> {
  const parsed = vendaInvestidorSchema.safeParse({
    investidor_id: String(formData.get("investidor_id") ?? ""),
    data: String(formData.get("data") ?? ""),
    aparelho: String(formData.get("aparelho") ?? ""),
    valor_compra: numeroOpcional(formData.get("valor_compra")),
    valor_venda: numeroOpcional(formData.get("valor_venda")),
    lucro_investidor: String(formData.get("lucro_investidor") ?? ""),
    simulada: formData.get("simulada") === "on" || formData.get("simulada") === "true",
    status: formData.get("em_estoque") === "true" ? "em_estoque" : "vendido",
    observacao: String(formData.get("observacao") ?? ""),
  });
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Sessão expirada" };

    await registrarVendaInvestidor({ ...parsed.data, usuario_id: user.id });
    revalidatePath(`/investidores/${parsed.data.investidor_id}`);
    revalidatePath("/investidor");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao registrar venda" };
  }
}

export async function excluirVendaInvestidorAction(vendaId: string, investidorId: string): Promise<ActionResult> {
  try {
    await excluirVendaInvestidor(vendaId);
    revalidatePath(`/investidores/${investidorId}`);
    revalidatePath("/investidor");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao excluir venda" };
  }
}

/** Fase 289 — liga (novo token) ou desliga o link aberto do investidor. RLS: só admin/gerente atualiza investidores. */
export async function alterarLinkInvestidorAction(investidorId: string, ligar: boolean): Promise<ActionResult<{ token: string | null }>> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Sessão expirada" };
    const token = ligar ? crypto.randomUUID() : null;
    const { data, error } = await supabase.from("investidores").update({ link_token: token }).eq("id", investidorId).select("id").maybeSingle();
    if (error) return { success: false, error: `Não foi possível alterar o link: ${error.message}` };
    if (!data) return { success: false, error: "Sem permissão para alterar este investidor" };
    revalidatePath(`/investidores/${investidorId}`);
    return { success: true, data: { token } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao alterar o link" };
  }
}
