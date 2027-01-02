"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import type { ActionResult } from "@/types";
import { processarMensagemGrupo, type CorpoMensagemGrupo, type ResultadoMensagemGrupo } from "./mensagem-grupo.service";
import { separarListasColadas } from "./separar-listas";

export interface MensagemRecebida {
  id: string;
  fonte_id: string | null;
  tipo: string | null;
  conteudo: string | null;
  resultado: string;
  detalhe: string | null;
  recebida_em: string;
}

function revalidar() {
  revalidatePath("/estoque/importacao-fornecedores");
  revalidatePath("/central-comercial/catalogo");
  revalidatePath("/loja", "layout");
}

/** Últimas mensagens que chegaram dos grupos de fornecedor, com o que aconteceu com cada uma. */
export async function listarMensagensRecebidasAction(limite = 40): Promise<ActionResult<{ mensagens: MensagemRecebida[] }>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("import_mensagens_recebidas")
      .select("id, fonte_id, tipo, conteudo, resultado, detalhe, recebida_em")
      .order("recebida_em", { ascending: false })
      .limit(limite);
    if (error) throw new Error(error.message);
    return { success: true, data: { mensagens: (data ?? []) as MensagemRecebida[] } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao listar mensagens" };
  }
}

/** Roda de novo uma mensagem registrada (ex.: foi ignorada ou deu erro), mesmo que já tenha sido processada. */
export async function reprocessarMensagemAction(id: string): Promise<ActionResult<ResultadoMensagemGrupo>> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    const admin = createAdminClient();
    const { data: m, error } = await admin.from("import_mensagens_recebidas").select("id, grupo_id, id_externo, autor, tipo, conteudo").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!m) return { success: false, error: "Mensagem não encontrada" };
    const body: CorpoMensagemGrupo = {
      grupoId: m.grupo_id ?? "",
      autor: m.autor ?? "",
      autorConfiavel: true,
      tipo: (m.tipo as CorpoMensagemGrupo["tipo"]) ?? "texto",
      conteudo: m.conteudo ?? "",
      idExterno: m.id_externo,
      encaminhada: false,
    };
    const r = await processarMensagemGrupo(admin, body, { forcar: true, registroId: m.id });
    revalidar();
    return r.ok ? { success: true, data: r } : { success: false, error: r.detalhe ?? "Erro ao reprocessar" };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao reprocessar" };
  }
}

export interface ResultadoColagem {
  total: number;
  aplicadas: number;
  resultados: ResultadoMensagemGrupo[];
}

/**
 * Plano B quando a lista não chegou pelo WhatsApp: cola o texto e escolhe o
 * fornecedor (fonte). Aceita VÁRIAS listas de uma vez (mensagens copiadas
 * juntas do WhatsApp, ou separadas por uma linha "---"): cada uma passa pelo
 * MESMO caminho da lista automática, uma depois da outra.
 */
export async function colarListaAction(fonteId: string, texto: string): Promise<ActionResult<ResultadoColagem>> {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const listas = separarListasColadas(texto);
  if (listas.length === 0) return { success: false, error: "Cole o texto da lista." };
  if (listas.length > 20) return { success: false, error: "Cole no máximo 20 listas de uma vez." };
  try {
    const admin = createAdminClient();
    const { data: fonte, error } = await admin.from("import_fontes").select("id, grupo_id, ativo").eq("id", fonteId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!fonte?.grupo_id) return { success: false, error: "Fornecedor não encontrado" };
    if (!fonte.ativo) return { success: false, error: "Essa fonte está desativada. Ative antes de colar a lista." };
    const resultados: ResultadoMensagemGrupo[] = [];
    for (const conteudo of listas) {
      resultados.push(await processarMensagemGrupo(admin, {
        grupoId: fonte.grupo_id,
        autor: "",
        autorConfiavel: true,
        tipo: "texto",
        conteudo,
        idExterno: `manual-${randomUUID()}`,
        encaminhada: false,
      }, { forcar: true }));
    }
    revalidar();
    return { success: true, data: { total: listas.length, aplicadas: resultados.filter((r) => r.resultado === "lista_aplicada").length, resultados } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao processar a lista" };
  }
}
