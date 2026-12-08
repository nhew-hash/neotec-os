/**
 * Aparelho de FORNECEDOR que saiu da lista continua com status
 * "disponivel" (a importação só tira do site, pra poder voltar se ele
 * reaparecer na lista). Pra venda só valem:
 *   - o que está na loja (ou sem localização definida);
 *   - o que está no fornecedor e ainda está na lista (publicado);
 *   - unidade de "lacrado sob encomenda" criada por uma proposta.
 * Filtro PostgREST pra usar em `.or(...)` junto do `status = disponivel`.
 */
export const FILTRO_APARELHO_VENDAVEL =
  "localizacao_estoque.is.null,localizacao_estoque.neq.fornecedor,disponivel_loja_virtual.eq.true,observacoes.like.\"Lacrado sob encomenda*\"";

/** Mesma regra do filtro acima, em memória. */
export function aparelhoVendavel(a: { localizacao_estoque?: string | null; disponivel_loja_virtual?: boolean | null; observacoes?: string | null }): boolean {
  return (
    !a.localizacao_estoque ||
    a.localizacao_estoque !== "fornecedor" ||
    a.disponivel_loja_virtual === true ||
    (a.observacoes ?? "").startsWith("Lacrado sob encomenda")
  );
}
