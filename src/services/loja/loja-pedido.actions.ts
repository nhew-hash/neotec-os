"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/types";

export interface ItemPedidoLojaInput {
  /**
   * "trade_in" é um item virtual (sem produto/aparelho/lacrado real por
   * trás) — usado só pelo 2º pagamento do trade-in "pagamento
   * antecipado" (Fase 238): o valor da estimativa, cobrado agora e
   * estornado manualmente depois da avaliação física. Não conta pra
   * baixa de estoque nem validação de disponibilidade.
   */
  tipo: "produto" | "aparelho" | "lacrado" | "trade_in";
  id: string;
  nome: string;
  quantidade: number;
  valor: number;
}

/**
 * "use server" — roda sempre no servidor, mesmo chamada a partir de um
 * componente de cliente na loja pública. O Service Role Key nunca sai
 * daqui, nunca vai pro navegador.
 */
export async function criarPedidoLojaAction(input: {
  nomeContato: string;
  telefoneContato: string;
  itens: ItemPedidoLojaInput[];
  origemFechamento: "whatsapp" | "pagamento_online";
  /** Entrega em mãos (cidade até 150 km de Araguari) ou retirada na loja. */
  tipoEntrega?: "retirada" | "entrega";
  cidadeEntrega?: string;
  bairroEntrega?: string;
  enderecoEntrega?: string;
  /** Como pretende pagar NA ENTREGA/RETIRADA — nada é cobrado online. */
  pagamentoPrevisto?: string;
}): Promise<ActionResult<{ pedidoId: string }>> {
  if (!input.nomeContato.trim() || !input.telefoneContato.trim()) {
    return { success: false, error: "Informe nome e telefone" };
  }
  if (input.itens.length === 0) {
    return { success: false, error: "Carrinho vazio" };
  }

  if (input.tipoEntrega === "entrega") {
    const { cidadeAtendida } = await import("./cidades-entrega");
    if (!input.cidadeEntrega || !cidadeAtendida(input.cidadeEntrega)) {
      return { success: false, error: "Escolha uma das cidades atendidas (até 150 km de Araguari) ou a retirada na loja" };
    }
  }

  try {
    const supabase = createAdminClient();
    const valorTotal = input.itens.reduce((acc, i) => acc + i.valor * i.quantidade, 0);

    const { data: pedido, error } = await supabase
      .from("pedidos_loja")
      .insert({
        nome_contato: input.nomeContato.trim(),
        telefone_contato: input.telefoneContato.replace(/\D/g, ""),
        valor_total: valorTotal,
        origem_fechamento: input.origemFechamento,
        tipo_entrega: input.tipoEntrega ?? "retirada",
        cidade_entrega: input.tipoEntrega === "entrega" ? input.cidadeEntrega ?? null : null,
        bairro_entrega: input.tipoEntrega === "entrega" ? input.bairroEntrega?.trim() || null : null,
        endereco_entrega: input.tipoEntrega === "entrega" ? input.enderecoEntrega?.trim() || null : null,
        observacao: input.pagamentoPrevisto ? `Pagamento na ${input.tipoEntrega === "entrega" ? "entrega" : "retirada"}: ${input.pagamentoPrevisto}` : null,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    const { error: erroItens } = await supabase.from("pedido_loja_itens").insert(
      input.itens.map((item) => ({
        pedido_id: pedido.id,
        produto_id: item.tipo === "produto" ? item.id : null,
        aparelho_id: item.tipo === "aparelho" ? item.id : null,
        lacrado_variante_id: item.tipo === "lacrado" ? item.id : null,
        nome_exibido: item.nome,
        quantidade: item.quantidade,
        valor: item.valor,
      }))
    );
    if (erroItens) throw new Error(erroItens.message);

    return { success: true, data: { pedidoId: pedido.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Erro ao criar pedido" };
  }
}
