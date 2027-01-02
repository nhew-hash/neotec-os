"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import type { ActionResult } from "@/types";
import { CARGOS_NEONEX, descricaoMudancaEtapa, ehEtapa, normalizarClienteNeonex } from "@/config/neonex";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function criarClienteNeonexAction(bruto: Record<string, unknown>): Promise<ActionResult<{ id: string }>> {
  const auth = await exigirCargo(CARGOS_NEONEX);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const r = normalizarClienteNeonex(bruto);
  if (!r.ok) return { success: false, error: r.erro };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("neonex_clientes")
    .insert({ ...r.dados, created_by: auth.userId, updated_by: auth.userId })
    .select("id")
    .single();
  if (error || !data) return { success: false, error: error?.message ?? "Não foi possível cadastrar." };

  await supabase.from("neonex_historico").insert({ cliente_id: data.id, tipo: "cadastro", descricao: descricaoMudancaEtapa(null, r.dados.etapa), usuario_id: auth.userId });
  revalidatePath("/neonex");
  return { success: true, data: { id: data.id } };
}

export async function salvarClienteNeonexAction(id: string, bruto: Record<string, unknown>): Promise<ActionResult> {
  if (!UUID.test(id)) return { success: false, error: "Cliente inválido." };
  const auth = await exigirCargo(CARGOS_NEONEX);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const r = normalizarClienteNeonex(bruto);
  if (!r.ok) return { success: false, error: r.erro };

  const supabase = await createClient();
  const { data: atual } = await supabase.from("neonex_clientes").select("etapa").eq("id", id).maybeSingle();
  if (!atual) return { success: false, error: "Cliente não encontrado." };

  const { error } = await supabase.from("neonex_clientes").update({ ...r.dados, updated_by: auth.userId }).eq("id", id);
  if (error) return { success: false, error: error.message };

  await supabase.from("neonex_historico").insert({
    cliente_id: id,
    tipo: atual.etapa !== r.dados.etapa ? "etapa" : "edicao",
    descricao: atual.etapa !== r.dados.etapa ? descricaoMudancaEtapa(atual.etapa, r.dados.etapa) : "Ficha atualizada",
    usuario_id: auth.userId,
  });
  revalidatePath("/neonex");
  revalidatePath(`/neonex/${id}`);
  return { success: true, data: undefined };
}

export async function moverEtapaNeonexAction(id: string, etapa: string): Promise<ActionResult> {
  if (!UUID.test(id)) return { success: false, error: "Cliente inválido." };
  if (!ehEtapa(etapa)) return { success: false, error: "Etapa inválida." };
  const auth = await exigirCargo(CARGOS_NEONEX);
  if (!auth.permitido) return { success: false, error: auth.erro };

  const supabase = await createClient();
  const { data: atual } = await supabase.from("neonex_clientes").select("etapa").eq("id", id).maybeSingle();
  if (!atual) return { success: false, error: "Cliente não encontrado." };
  if (atual.etapa === etapa) return { success: true, data: undefined };

  const mudanca: Record<string, unknown> = { etapa, updated_by: auth.userId };
  if (etapa !== "perdido") mudanca.motivo_perda = null;
  const { error } = await supabase.from("neonex_clientes").update(mudanca).eq("id", id);
  if (error) return { success: false, error: error.message };

  await supabase.from("neonex_historico").insert({ cliente_id: id, tipo: "etapa", descricao: descricaoMudancaEtapa(atual.etapa, etapa), usuario_id: auth.userId });
  revalidatePath("/neonex");
  revalidatePath(`/neonex/${id}`);
  return { success: true, data: undefined };
}

export async function anotarNeonexAction(id: string, nota: string): Promise<ActionResult> {
  if (!UUID.test(id)) return { success: false, error: "Cliente inválido." };
  const texto = nota.trim().slice(0, 2000);
  if (!texto) return { success: false, error: "Escreva a anotação." };
  const auth = await exigirCargo(CARGOS_NEONEX);
  if (!auth.permitido) return { success: false, error: auth.erro };

  const supabase = await createClient();
  const { error } = await supabase.from("neonex_historico").insert({ cliente_id: id, tipo: "nota", descricao: texto, usuario_id: auth.userId });
  if (error) return { success: false, error: error.message };
  revalidatePath(`/neonex/${id}`);
  return { success: true, data: undefined };
}
