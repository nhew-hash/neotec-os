/**
 * Número OFICIAL do WhatsApp comercial da Neotec — único lugar do código.
 * Pode ser trocado sem deploy de código via `NEXT_PUBLIC_WHATSAPP_COMERCIAL`
 * (só dígitos, com 55 + DDD). O padrão é o número que o site já usava
 * nos botões de WhatsApp da loja.
 */
export const WHATSAPP_COMERCIAL = (process.env.NEXT_PUBLIC_WHATSAPP_COMERCIAL || "5534988178338").replace(/\D/g, "");

/** Link wa.me com a mensagem já preenchida. */
export function linkWhatsappComercial(mensagem?: string): string {
  return mensagem ? `https://wa.me/${WHATSAPP_COMERCIAL}?text=${encodeURIComponent(mensagem)}` : `https://wa.me/${WHATSAPP_COMERCIAL}`;
}
