import Link from "next/link";
import { Handshake, Store, ShieldCheck, CreditCard, MessageCircle } from "lucide-react";
import { MapaEntrega } from "@/components/loja/mapa-entrega";
import { CIDADES_ENTREGA, RAIO_ENTREGA_KM } from "@/services/loja/cidades-entrega";

export const metadata = {
  title: "Entrega em mãos — Neotec Araguari",
  description: `Levamos seu iPhone até você em ${CIDADES_ENTREGA.length} cidades a até ${RAIO_ENTREGA_KM} km de Araguari (MG e GO). Você confere o aparelho e paga na hora.`,
};

const PASSOS = [
  { icone: MessageCircle, titulo: "Escolha e reserve", texto: "Monte o pedido no site e mande pelo WhatsApp. O aparelho fica reservado no seu nome." },
  { icone: Handshake, titulo: "A gente vai até você", texto: "Combinamos dia e horário e um vendedor da Neotec leva o aparelho em mãos. Ou você retira na loja." },
  { icone: ShieldCheck, titulo: "Confira antes de pagar", texto: "Liga, testa, confere bateria e IMEI. Só depois de tudo certo você paga." },
  { icone: CreditCard, titulo: "Pague na hora", texto: "Pix, dinheiro ou cartão: até 12x sem juros (ou até 18x com juros) na maquininha. Nada de link de pagamento." },
];

export default function EntregaPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">Entrega em mãos</p>
      <h1 className="mb-3 font-display text-section-title tracking-tight text-foreground sm:text-3xl">
        Levamos até você, em até {RAIO_ENTREGA_KM} km de Araguari
      </h1>
      <p className="mb-10 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Não vendemos por link de pagamento nem por checkout online — é mais seguro para você e para nós.
        Um vendedor da Neotec entrega o aparelho pessoalmente em {CIDADES_ENTREGA.length} cidades de Minas e Goiás,
        ou você retira na loja, na Rua Rui Barbosa, 355 — Araguari.
      </p>

      <div className="mb-12 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PASSOS.map((p, i) => (
          <div key={p.titulo} className="rounded-2xl border border-black/[0.06] bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
              <p.icone className="h-4 w-4 text-primary" />
            </div>
            <p className="text-sm font-semibold text-foreground">{p.titulo}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.texto}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-4 font-display text-lg font-semibold text-foreground">Cidades atendidas</h2>
      <MapaEntrega />

      <div className="mt-12 flex flex-col items-center gap-3 rounded-2xl bg-[#FAFBFC] p-6 text-center">
        <Store className="h-5 w-5 text-primary" />
        <p className="text-sm font-medium text-foreground">Prefere vir até a loja?</p>
        <p className="text-sm text-muted-foreground">Rua Rui Barbosa, 355 — Araguari, MG. Separamos o aparelho para você.</p>
        <Link href="/loja" className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Ver aparelhos</Link>
      </div>
    </div>
  );
}
