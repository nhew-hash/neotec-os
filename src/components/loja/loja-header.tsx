"use client";

import Link from "next/link";
import { ShoppingBag, Menu, X, Repeat, Sparkles, User, ChevronDown, Handshake } from "lucide-react";
import { useState } from "react";
import { CATEGORIAS_LOJA, hrefCategoria } from "./categorias";
import { useCarrinho } from "./carrinho-context";
import { BuscaLoja } from "./busca-loja";
import { Button } from "@/components/ui/button";

/** iPhone Lacrado, iPhone Seminovo, Android/Tablet, iPad, Mac, Apple Watch — o resto vai em "Mais". */
const CATEGORIAS_VISIVEIS = 6;

export function LojaHeader() {
  const { totalItens } = useCarrinho();
  const [menuAberto, setMenuAberto] = useState(false);
  const [logoFalhou, setLogoFalhou] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/loja" className="flex shrink-0 items-center gap-2">
            {logoFalhou ? (
              <>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-white">N</div>
                <span className="font-display text-lg font-semibold tracking-tight text-foreground">Neotec</span>
              </>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/logo-neotec.png"
                alt="Neotec"
                className="h-9 w-auto shrink-0 object-contain sm:h-8"
                onError={() => setLogoFalhou(true)}
              />
            )}
          </Link>

          {/* Antes rolava de lado (Fase 250) e Perfumes, Acessórios, Eletrônicos e
              "Troque seu usado" ficavam escondidos sem nenhum sinal. Agora: as
              categorias principais ficam visíveis e o resto vai para "Mais". */}
          <nav className="hidden min-w-0 items-center gap-5 lg:flex">
            <Link href="/loja/encontre-seu-iphone" className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />Encontre seu iPhone ideal
            </Link>
            {CATEGORIAS_LOJA.slice(0, CATEGORIAS_VISIVEIS).map((c) => (
              <Link key={c.valor} href={hrefCategoria(c.valor)} className="shrink-0 whitespace-nowrap text-sm font-medium text-foreground/80 transition-colors hover:text-primary">
                {c.label}
              </Link>
            ))}
            <details className="group relative shrink-0">
              <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap text-sm font-medium text-foreground/80 transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                Mais<ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="absolute right-0 top-full z-40 mt-3 flex min-w-[220px] flex-col rounded-xl border border-black/[0.06] bg-white p-2 shadow-lg">
                {CATEGORIAS_LOJA.slice(CATEGORIAS_VISIVEIS).map((c) => (
                  <Link key={c.valor} href={hrefCategoria(c.valor)} className="rounded-lg px-3 py-2 text-sm text-foreground/80 hover:bg-secondary hover:text-primary">
                    {c.label}
                  </Link>
                ))}
                <Link href="/loja/trade-in" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-foreground/80 hover:bg-secondary hover:text-primary">
                  <Repeat className="h-3.5 w-3.5" />Troque seu usado
                </Link>
                <Link href="/loja/entrega" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-foreground/80 hover:bg-secondary hover:text-primary">
                  <Handshake className="h-3.5 w-3.5" />Entrega em mãos
                </Link>
              </div>
            </details>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <BuscaLoja />
          <Link href="/portal/login" className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-secondary" title="Minha conta">
            <User className="h-5 w-5 text-foreground" />
          </Link>
          <Link href="/loja/carrinho" className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-secondary">
            <ShoppingBag className="h-5 w-5 text-foreground" />
            {totalItens > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
                {totalItens}
              </span>
            )}
          </Link>
          <Button type="button" variant="ghost" size="icon" pill className="lg:hidden" onClick={() => setMenuAberto((v) => !v)}>
            {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {menuAberto && (
        <nav className="flex max-h-[70vh] flex-col overflow-y-auto border-t border-black/[0.06] bg-white px-4 py-2 lg:hidden">
          <Link href="/loja/encontre-seu-iphone" className="flex items-center gap-1.5 py-2.5 text-sm font-semibold text-primary" onClick={() => setMenuAberto(false)}>
            <Sparkles className="h-4 w-4" />Encontre seu iPhone ideal
          </Link>
          {CATEGORIAS_LOJA.map((c) => (
            <Link key={c.valor} href={hrefCategoria(c.valor)} className="py-2.5 text-sm font-medium text-foreground" onClick={() => setMenuAberto(false)}>
              {c.emoji} {c.label}
            </Link>
          ))}
          <Link href="/loja/trade-in" className="flex items-center gap-1.5 py-2.5 text-sm font-medium text-foreground" onClick={() => setMenuAberto(false)}>
            <Repeat className="h-4 w-4" />Troque seu usado
          </Link>
          <Link href="/loja/entrega" className="flex items-center gap-1.5 py-2.5 text-sm font-medium text-foreground" onClick={() => setMenuAberto(false)}>
            <Handshake className="h-4 w-4" />Entrega em mãos (até 150 km)
          </Link>
          <Link href="/portal/login" className="flex items-center gap-1.5 border-t border-black/[0.06] py-2.5 text-sm font-medium text-foreground" onClick={() => setMenuAberto(false)}>
            <User className="h-4 w-4" />Minha conta
          </Link>
        </nav>
      )}
    </header>
  );
}
