"use server";

import { revalidatePath } from "next/cache";
import { atualizarConfigPrecificacao, atualizarTaxaParcelamento, adicionarTaxaParcelamento, alternarTaxaParcelamento } from "./config-precificacao.service";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import type { ActionResult, ConfiguracaoPrecificacao } from "@/types";

function revalidar() {
  revalidatePath("/configuracoes/financeiro/parcelamento");
  revalidatePath("/loja", "layout");
}

export async function atualizarConfigPrecificacaoAction(
  input: Partial<Pick<ConfiguracaoPrecificacao, "modo_juros" | "desconto_pix_percentual" | "parcelas_sem_juros_ate" | "cashback_percentual_padrao" | "whatsapp_notificacao_staff">>
): Promise<ActionResult> {
  const auth = await exigirCargo(["admin"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    await atualizarConfigPrecificacao(input);
    revalidar();
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao salvar" };
  }
}

export async function atualizarTaxaParcelamentoAction(id: string, taxaPercentual: number): Promise<ActionResult> {
  const auth = await exigirCargo(["admin"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    await atualizarTaxaParcelamento(id, taxaPercentual);
    revalidar();
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao salvar" };
  }
}

export async function adicionarTaxaParcelamentoAction(parcela: number, taxaPercentual: number): Promise<ActionResult> {
  const auth = await exigirCargo(["admin"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!Number.isInteger(parcela) || parcela < 1 || parcela > 18) return { success: false, error: "A parcela precisa estar entre 1x e 18x" };
  if (!(taxaPercentual >= 0 && taxaPercentual < 100)) return { success: false, error: "Taxa inválida" };
  try {
    await adicionarTaxaParcelamento(parcela, taxaPercentual);
    revalidar();
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao salvar" };
  }
}

export async function alternarTaxaParcelamentoAction(id: string, ativo: boolean): Promise<ActionResult> {
  const auth = await exigirCargo(["admin"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    await alternarTaxaParcelamento(id, ativo);
    revalidar();
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao salvar" };
  }
}
