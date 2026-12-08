import { redirect } from "next/navigation";

/**
 * O site não vende mais com pagamento online (checkout/link de pagamento):
 * o pedido é reservado pelo carrinho e pago na entrega em mãos ou na retirada
 * na loja. Quem chegar aqui por link antigo vai para o carrinho.
 * O fluxo antigo (Mercado Pago) continua no histórico do git, se um dia voltar.
 */
export default function CheckoutPage() {
  redirect("/loja/carrinho");
}
