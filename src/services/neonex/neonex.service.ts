import { createClient } from "@/lib/supabase/server";
import type { ClienteNeonex } from "@/config/neonex";

export interface HistoricoNeonex {
  id: string;
  tipo: string;
  descricao: string | null;
  created_at: string;
  usuario: { nome: string } | null;
}

/** Todos os clientes da Neonex (a RLS já limita à equipe da loja). */
export async function listarClientesNeonex(): Promise<ClienteNeonex[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("neonex_clientes").select("*").order("updated_at", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as ClienteNeonex[];
}

export async function obterClienteNeonex(id: string): Promise<ClienteNeonex | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("neonex_clientes").select("*").eq("id", id).maybeSingle();
  return (data as ClienteNeonex | null) ?? null;
}

export async function listarHistoricoNeonex(clienteId: string): Promise<HistoricoNeonex[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("neonex_historico")
    .select("id, tipo, descricao, created_at, usuario:usuarios(nome)")
    .eq("cliente_id", clienteId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as unknown as HistoricoNeonex[];
}
