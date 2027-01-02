"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { statusLeadValido } from "./funis";
import type { ActionResult } from "@/types";

const CARGOS = ["admin", "gerente", "vendedor"] as const;
const UUID = /^[0-9a-f-]{36}$/i;

export async function atualizarLeadFunilAction(
  id: string,
  campos: { status?: string; responsavelId?: string | null; observacoes?: string },
): Promise<ActionResult> {
  const auth = await exigirCargo(CARGOS);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!UUID.test(id)) return { success: false, error: "Lead inválido." };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (campos.status !== undefined) {
    if (!statusLeadValido(campos.status)) return { success: false, error: "Status inválido." };
    patch.status = campos.status;
  }
  if (campos.responsavelId !== undefined) {
    if (campos.responsavelId !== null && !UUID.test(campos.responsavelId)) return { success: false, error: "Responsável inválido." };
    patch.responsavel_id = campos.responsavelId;
  }
  if (campos.observacoes !== undefined) patch.observacoes = campos.observacoes.slice(0, 2000) || null;

  const supabase = await createClient();
  const { error } = await supabase.from("leads_funil").update(patch).eq("id", id);
  if (error) return { success: false, error: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/crm/leads-funis");
  return { success: true, data: undefined };
}
