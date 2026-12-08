"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";
import { FILTRO_APARELHO_VENDAVEL } from "@/services/estoque/filtro-vendavel";

/**
 * Fase 277 — seminovos SOB ENCOMENDA: modelo que pode faltar no estoque e
 * no fornecedor, mas que a loja consegue trazer em ~2 dias. Aparece no site
 * com preço base ("a partir de"), mesmo sem nenhuma unidade.
 */
export interface EncomendaSeminovo {
  id: string;
  produto_id: string;
  modelo: string;
  armazenamento_gb: number | null;
  preco_base: number | null;
  prazo_dias: number;
  ativo: boolean;
  ordem: number;
  produto_slug: string | null;
  unidades_disponiveis: number;
}

export async function listarEncomendasAction(): Promise<ActionResult<{ encomendas: EncomendaSeminovo[] }>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("seminovos_encomenda")
      .select("id, produto_id, modelo, armazenamento_gb, preco_base, prazo_dias, ativo, ordem, produto:produtos(slug)")
      .order("ordem")
      .order("armazenamento_gb");
    if (error) throw new Error(error.message);

    const produtoIds = [...new Set((data ?? []).map((e) => e.produto_id))];
    const contagem: Record<string, number> = {};
    if (produtoIds.length) {
      const { data: aparelhos } = await supabase.from("aparelhos").select("produto_id").in("produto_id", produtoIds).eq("status", "disponivel").or(FILTRO_APARELHO_VENDAVEL);
      for (const a of aparelhos ?? []) contagem[a.produto_id as string] = (contagem[a.produto_id as string] ?? 0) + 1;
    }

    const encomendas = (data ?? []).map((e) => {
      const produto = e.produto as unknown as { slug: string | null } | null;
      return {
        id: e.id,
        produto_id: e.produto_id,
        modelo: e.modelo,
        armazenamento_gb: e.armazenamento_gb,
        preco_base: e.preco_base == null ? null : Number(e.preco_base),
        prazo_dias: e.prazo_dias,
        ativo: e.ativo,
        ordem: e.ordem,
        produto_slug: produto?.slug ?? null,
        unidades_disponiveis: contagem[e.produto_id] ?? 0,
      } satisfies EncomendaSeminovo;
    });
    return { success: true, data: { encomendas } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao listar encomendas" };
  }
}

export async function salvarEncomendaAction(
  id: string,
  input: { precoBase: number | null; prazoDias: number; ativo: boolean; armazenamentoGb: number | null }
): Promise<ActionResult> {
  try {
    if (input.ativo && !(input.precoBase && input.precoBase > 0)) throw new Error("Para ativar, informe o preço base");
    if (!Number.isInteger(input.prazoDias) || input.prazoDias < 1 || input.prazoDias > 30) throw new Error("Prazo entre 1 e 30 dias");
    const supabase = await createClient();
    const { error } = await supabase
      .from("seminovos_encomenda")
      .update({ preco_base: input.precoBase, prazo_dias: input.prazoDias, ativo: input.ativo, armazenamento_gb: input.armazenamentoGb })
      .eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/estoque/encomenda");
    revalidatePath("/loja", "layout");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao salvar" };
  }
}

/** Nova opção: mesmo modelo com outra memória, ou um modelo que ainda não está na lista. */
export async function criarEncomendaAction(input: { modelo: string; armazenamentoGb: number | null; precoBase: number; prazoDias?: number }): Promise<ActionResult> {
  try {
    const modelo = input.modelo.trim();
    if (!modelo) throw new Error("Informe o modelo");
    if (!(input.precoBase > 0)) throw new Error("Informe o preço base");
    const supabase = await createClient();
    const { data: produtos, error: erroProduto } = await supabase
      .from("produtos")
      .select("id, visivel_loja")
      .ilike("nome", modelo)
      .eq("status", "ativo")
      .order("visivel_loja", { ascending: false })
      .limit(1);
    if (erroProduto) throw new Error(erroProduto.message);
    const produto = produtos?.[0];
    if (!produto) throw new Error(`Não achei o produto "${modelo}" no catálogo — cadastre o modelo primeiro`);

    const { error } = await supabase.from("seminovos_encomenda").insert({
      produto_id: produto.id,
      modelo,
      armazenamento_gb: input.armazenamentoGb,
      preco_base: input.precoBase,
      prazo_dias: input.prazoDias ?? 2,
      ativo: true,
      ordem: 100,
    });
    if (error) throw new Error(error.code === "23505" ? "Esse modelo/memória já está na lista" : error.message);
    revalidatePath("/estoque/encomenda");
    revalidatePath("/loja", "layout");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao criar" };
  }
}
