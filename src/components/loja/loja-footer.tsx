"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, MapPin, Handshake } from "lucide-react";
import { CATEGORIAS_LOJA, hrefCategoria } from "./categorias";

export function LojaFooter() {
  const [logoFalhou, setLogoFalhou] = useState(false);

  return (
    <footer className="mt-12 border-t border-black/[0.06] bg-[#FAFBFC] sm:mt-16">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-12 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          {logoFalhou ? (
            <span className="mb-3 block font-display text-base font-semibold tracking-tight text-foreground">Neotec</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/logo-neotec.png" alt="Neotec" className="mb-3 h-7 w-auto object-contain" onError={() => setLogoFalhou(true)} />
          )}
          <p className="text-sm text-muted-foreground">Assistência técnica e loja especializada em produtos Apple, em Araguari. Entregamos em mãos em até 150 km — você confere e paga na hora.</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Categorias</p>
          <div className="flex flex-col gap-2">
            {CATEGORIAS_LOJA.map((c) => (
              <Link key={c.valor} href={hrefCategoria(c.valor)} className="text-sm text-foreground/80 hover:text-primary">{c.label}</Link>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contato</p>
          <a
            href="https://wa.me/5534988178338" target="_blank" rel="noopener noreferrer"
            onClick={() => void import("./loja-tracking-provider").then(({ rastrearContact }) => rastrearContact())}
            className="flex items-center gap-1.5 text-sm text-foreground/80 hover:text-primary"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden />WhatsApp
          </a>
          <Link href="/loja/entrega" className="mt-2 flex items-center gap-1.5 text-sm text-foreground/80 hover:text-primary">
            <Handshake className="h-3.5 w-3.5" aria-hidden />Entrega em mãos
          </Link>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assistência</p>
          <Link href="/consultar-os" className="flex items-center gap-1.5 text-sm text-foreground/80 hover:text-primary">
            <MapPin className="h-3.5 w-3.5" aria-hidden />Acompanhar OS
          </Link>
        </div>
      </div>
      <div className="border-t border-black/[0.06] py-4 text-center text-xs text-muted-foreground">
        © Neotec Araguari. Todos os direitos reservados.
      </div>
    </footer>
  );
}
