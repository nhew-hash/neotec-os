"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { expirarListasVencidas, reprecificarItensAtivos } from "./aplicacao.service";

export interface FonteImportacao {
  id: string;
  fornecedor: string;
  grupo_id: string | null;
  nome_grupo: string | null;
  autores_permitidos: string[];
  aceita_encaminhada: boolean;
  ativo: boolean;
  /** Parser usado (goat/realeza) quando o fornecedor é novo; null = o próprio nome do fornecedor. */
  formato_lista: string | null;
  /** Onde ficam os aparelhos quando a lista não diz (ex: "UDI"). */
  estoque_padrao: string | null;
  created_at: string;
}

export interface ExecucaoImportacao {
  id: string;
  fornecedor: string;
  tipo_lista: string;
  aplicado: boolean;
  travada_por_seguranca: boolean;
  motivo_trava: string | null;
  resumo_whatsapp: string | null;
  created_at: string;
}

/** Lista todas as fontes, incluindo rascunhos (grupos vistos mas ainda não configurados) — rascunho primeiro, pra chamar atenção. */
export async function listarFontesAction(): Promise<ActionResult<{ fontes: FonteImportacao[] }>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("import_fontes").select("*").order("ativo", { ascending: true }).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { success: true, data: { fontes: (data ?? []) as FonteImportacao[] } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao listar fontes" };
  }
}

export async function atualizarFonteAction(
  id: string,
  input: {
    fornecedor: string;
    ativo: boolean;
    nomeGrupo?: string | null;
    autoresPermitidos?: string[];
    formatoLista?: string | null;
    estoquePadrao?: string | null;
  }
): Promise<ActionResult> {
  try {
    const fornecedor = input.fornecedor.trim().toLowerCase();
    if (!fornecedor) throw new Error("Informe o fornecedor");
    const conhecido = fornecedor === "goat" || fornecedor === "realeza" || fornecedor === "desconhecido";
    if (!conhecido && input.formatoLista !== "goat" && input.formatoLista !== "realeza") {
      throw new Error("Fornecedor novo precisa dizer se a lista é no estilo Goat ou Realeza");
    }
    const supabase = await createClient();
    const update: Record<string, unknown> = { fornecedor, ativo: input.ativo };
    if (input.formatoLista !== undefined) update.formato_lista = conhecido ? null : input.formatoLista;
    if (input.estoquePadrao !== undefined) update.estoque_padrao = input.estoquePadrao?.trim().toUpperCase() || null;
    if (input.nomeGrupo !== undefined) update.nome_grupo = input.nomeGrupo;
    if (input.autoresPermitidos !== undefined) update.autores_permitidos = input.autoresPermitidos;

    const { error } = await supabase.from("import_fontes").update(update).eq("id", id);
    if (error) throw new Error(error.message);

    revalidatePath("/estoque/importacao-fornecedores");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao atualizar fonte" };
  }
}

/** Cadastro manual — pra quando você já sabe o JID do grupo (ex: copiou de outro lugar) e não quer esperar a primeira mensagem chegar pra virar rascunho. */
export async function criarFonteAction(input: { fornecedor: string; grupoId: string; nomeGrupo?: string }): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("import_fontes").insert({
      fornecedor: input.fornecedor,
      grupo_id: input.grupoId,
      nome_grupo: input.nomeGrupo ?? null,
      ativo: true,
    });
    if (error) throw new Error(error.message);

    revalidatePath("/estoque/importacao-fornecedores");
    return { success: true, data: undefined };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao criar fonte" };
  }
}

export async function listarExecucoesRecentesAction(limite = 100): Promise<ActionResult<{ execucoes: ExecucaoImportacao[] }>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("import_execucoes")
      .select("id, fornecedor, tipo_lista, aplicado, travada_por_seguranca, motivo_trava, resumo_whatsapp, created_at")
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw new Error(error.message);
    return { success: true, data: { execucoes: (data ?? []) as ExecucaoImportacao[] } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao listar execuções" };
  }
}

export interface DetalheExecucao {
  mensagem_bruta: string | null;
  itens_descartados: unknown;
  diff: unknown;
}

/** Texto ORIGINAL da lista + descartes + diff — carregado sob demanda (é grande, não vai na listagem). */
export async function obterDetalheExecucaoAction(id: string): Promise<ActionResult<DetalheExecucao>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("import_execucoes")
      .select("mensagem_bruta, itens_descartados, diff")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, error: "Execução não encontrada" };
    return { success: true, data: data as DetalheExecucao };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao carregar detalhe" };
  }
}

/**
 * Botão "Recalcular preços e limpar listas velhas": aplica a regra de lucro
 * atual em tudo que está nas listas e tira da venda o que é de lista vencida
 * (sem atualização há mais de 3 dias) ou de oferta de lacrado sem item por trás.
 */
export async function recalcularPrecosListasAction(): Promise<ActionResult<{ itens: number; listasVencidas: string[]; aparelhosRetirados: number; ofertasDesligadas: number; produtosOcultos: number }>> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    const admin = createAdminClient();
    const vencidas = await expirarListasVencidas(admin);
    const { itens } = await reprecificarItensAtivos(admin);
    revalidatePath("/estoque/importacao-fornecedores");
    revalidatePath("/central-comercial/catalogo");
    revalidatePath("/loja", "layout");
    return {
      success: true,
      data: { itens, listasVencidas: vencidas.listas, aparelhosRetirados: vencidas.aparelhos, ofertasDesligadas: vencidas.ofertas, produtosOcultos: vencidas.produtos },
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao recalcular" };
  }
}
