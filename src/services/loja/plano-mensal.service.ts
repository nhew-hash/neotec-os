import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { montarTabelaPlano, type LinhaTabelaPlano, type ModeloPlano } from "@/config/boleto";

/**
 * Tabela do plano mensal pro site: a mesma do Crediário (`ci_condicoes`,
 * modalidade neoloc, ativas) que a IA do WhatsApp usa. Só os quatro números
 * públicos de cada modelo. Guarda por 5 minutos; se o banco falhar, o site
 * mostra o plano sem valores em vez de quebrar.
 */
export const carregarTabelaPlano = unstable_cache(
  async (): Promise<ModeloPlano[]> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("ci_condicoes")
      .select("modelo, entrada, parcelas, valor_parcela")
      .eq("modalidade", "neoloc")
      .eq("ativo", true)
      .limit(100);
    if (error) throw error;
    return montarTabelaPlano((data ?? []) as LinhaTabelaPlano[]);
  },
  ["tabela-plano-mensal"],
  { revalidate: 300, tags: ["tabela-plano-mensal"] },
);

export async function carregarTabelaPlanoSeguro(): Promise<ModeloPlano[]> {
  return carregarTabelaPlano().catch(() => []);
}
