import Link from "next/link";
import { Handshake } from "lucide-react";
import { CIDADES_ENTREGA, RAIO_ENTREGA_KM } from "@/services/loja/cidades-entrega";

/**
 * Antes anunciava frete para todo o Brasil. A loja não despacha mais nem
 * vende por pagamento online: entrega em mãos em até 150 km de Araguari
 * (pagamento na hora) ou retirada na loja.
 */
export async function OfertaFrete() {
  return (
    <Link href="/loja/entrega" className="flex items-center gap-2 rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-medium text-success-text">
      <Handshake className="h-4 w-4 shrink-0" />
      🤝 Entrega em mãos em {CIDADES_ENTREGA.length} cidades (até {RAIO_ENTREGA_KM} km de Araguari) — você confere e paga na hora
    </Link>
  );
}
