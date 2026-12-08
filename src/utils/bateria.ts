/**
 * Regras de bateria dos seminovos (pedido do dono, 12/2026).
 *
 * Antes: seminovo com bateria abaixo de 80% nem entrava no site.
 * Agora entra. Abaixo de 78% o cliente escolhe na hora:
 *   - leva como está, pelo preço normal, ou
 *   - leva com bateria NOVA (100%) por +R$150.
 * Vale pros aparelhos das listas de fornecedor e pros da loja.
 */

/** Abaixo disso o site oferece a troca por bateria nova. */
export const BATERIA_LIMITE_TROCA = 78;

/** Quanto custa sair com bateria nova (100%). */
export const VALOR_BATERIA_NOVA = 150;

/**
 * Abaixo disso a importação descarta: não é regra de negócio, é rede de
 * segurança contra número lido errado da lista (ex.: "12%" que era outra coisa).
 */
export const BATERIA_MINIMA_IMPORTACAO = 50;

export function ofereceBateriaNova(bateria: number | null | undefined, condicao?: string | null): boolean {
  if (bateria == null) return false;
  if (condicao && condicao.toLowerCase() === "novo") return false;
  return bateria < BATERIA_LIMITE_TROCA;
}
