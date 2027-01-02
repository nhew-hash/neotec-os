import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InvestidorMovimento, InvestidorVenda } from "@/types";

/**
 * Fase 289 — extrato aberto do investidor (/meu-investimento/<token>).
 * Lê com a service role, mas SEMPRE filtrando pelo token: só sai o extrato,
 * as vendas e os telefones do investidor dono do token. Nada de custo interno
 * da loja, nada de outro investidor.
 */
export async function buscarExtratoPublico(token: string): Promise<{
  nome: string;
  movimentos: InvestidorMovimento[];
  vendas: InvestidorVenda[];
} | null> {
  if (!z.string().uuid().safeParse(token).success) return null;
  const admin = createAdminClient();
  const { data: investidor } = await admin
    .from("investidores").select("id, nome, ativo").eq("link_token", token).maybeSingle();
  if (!investidor || !investidor.ativo) return null;

  const [{ data: movimentos }, { data: vendas }] = await Promise.all([
    admin.from("investidor_movimentos").select("id, investidor_id, tipo, valor, observacao, data").eq("investidor_id", investidor.id).order("data", { ascending: false }),
    admin.from("investidor_vendas").select("*").eq("investidor_id", investidor.id).order("data", { ascending: false }),
  ]);

  return {
    nome: investidor.nome,
    movimentos: (movimentos ?? []).map((m) => ({ ...m, usuario_id: null })) as InvestidorMovimento[],
    vendas: ((vendas ?? []) as InvestidorVenda[]).map((v) => ({ ...v, usuario_id: null })),
  };
}
