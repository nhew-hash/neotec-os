/**
 * As formas de comprar usando o aparelho antigo como parte do
 * pagamento — fonte única, usada tanto nas opções mostradas no site
 * (depois da estimativa) quanto no texto que o bot manda pro cliente
 * quando perguntam "como funciona a troca". Mudar a explicação aqui
 * muda nos dois lugares ao mesmo tempo.
 */

/**
 * "pagamento_antecipado" e "enviar_aparelho" ficaram só por compatibilidade
 * com avaliações antigas: o site não vende mais por pagamento online nem pede
 * para o cliente despachar o aparelho. Hoje são duas formas, ambas com
 * avaliação física na hora: a Neotec vai até o cliente (até 150 km de
 * Araguari) ou o cliente vem à loja.
 */
export type FormaCompraTroca = "entrega_em_maos" | "presencial" | "pagamento_antecipado" | "enviar_aparelho";

export interface OpcaoCompraTroca {
  id: FormaCompraTroca;
  emoji: string;
  titulo: string;
  resumo: string;
  descricao: string;
}

export const OPCOES_COMPRA_TROCA: OpcaoCompraTroca[] = [
  {
    id: "entrega_em_maos",
    emoji: "🤝",
    titulo: "Vamos até você",
    resumo: "Levamos o iPhone novo, avaliamos o seu na hora e você paga só a diferença",
    descricao:
      "Um vendedor da Neotec vai até você (cidades a até 150 km de Araguari) com o iPhone escolhido. Avaliamos seu aparelho ali mesmo, na sua frente, e você paga só a diferença — Pix, dinheiro ou cartão em até 12x sem juros (ou 18x com juros) na maquininha. Nada de link de pagamento nem de despachar aparelho.",
  },
  {
    id: "presencial",
    emoji: "🏪",
    titulo: "Na loja",
    resumo: "Vem na loja, avaliamos na hora e você já sai com o iPhone",
    descricao:
      "Você vem até a loja (Rua Rui Barbosa, 355 — Araguari) com o aparelho. Avaliamos na hora, calculamos o valor da troca e você já sai com o iPhone novo, pagando só a diferença.",
  },
];

/** Texto corrido (formatação WhatsApp) — usado pelo bot e disponível pra qualquer outro canal que precise da versão em texto único. */
export function montarTextoComoFuncionaTroca(): string {
  const linhas = OPCOES_COMPRA_TROCA.map((op) => `${op.emoji} *${op.titulo}*\n${op.descricao}`);
  return `📱 *Como funciona a troca do seu aparelho por um iPhone na Neotec*\n\nVocê pode usar seu aparelho atual como parte do pagamento, de 2 formas, sempre com avaliação na hora:\n\n${linhas.join("\n\n")}\n\n🍎 Neotec — seu próximo iPhone começa aqui.`;
}
