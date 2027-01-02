"use client";

import Link from "next/link";
import { ShoppingBag, Menu, Repeat, Sparkles, User, ChevronDown, Handshake } from "lucide-react";
import { useState } from "react";
import { CATEGORIAS_LOJA, hrefCategoria, iconeCategoria } from "./categorias";
import { useCarrinho } from "./carrinho-context";
import { BuscaLoja } from "./busca-loja";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * Notebook (lg, 1024–1279px): 4 categorias visíveis. Tela grande (xl+): 6.
 * Antes eram 6 fixas e, até ~1440px, o "Mais" encostava na lupa (em
 * 1024px passava por baixo dos ícones). As que saem no notebook entram
 * no "Mais" só nessa faixa de tela.
 */
const CATEGORIAS_LG = 4;
const CATEGORIAS_XL = 6;

const linkNav =
  "shrink-0 whitespace-nowrap rounded-md text-sm font-medium text-foreground/80 outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4";
const botaoIcone =
  "flex h-10 w-10 items-center justify-center rounded-full outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary";
const itemMais = "rounded-lg px-3 py-2 text-foreground/80 focus:bg-secondary focus:text-primary";
const itemCelular = "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-foreground transition-colors active:bg-secondary";

export function LojaHeader() {
  const { totalItens } = useCarrinho();
  const [menuAberto, setMenuAberto] = useState(false);
  const [logoFalhou, setLogoFalhou] = useState(false);

  const fechar = () => setMenuAberto(false);

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/loja" className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="Neotec, página inicial">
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
                width={100}
                height={32}
                className="h-9 w-auto shrink-0 object-contain sm:h-8"
                onError={() => setLogoFalhou(true)}
              />
            )}
          </Link>

          <nav aria-label="Categorias" className="hidden min-w-0 items-center gap-5 lg:flex xl:gap-4">
            <Link href="/loja/encontre-seu-iphone" className={`${linkNav} flex items-center gap-1 font-semibold text-primary`}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden />Encontre seu iPhone ideal
            </Link>
            {CATEGORIAS_LOJA.slice(0, CATEGORIAS_XL).map((c, i) => (
              <Link key={c.valor} href={hrefCategoria(c.valor)} className={`${linkNav} ${i >= CATEGORIAS_LG ? "hidden xl:inline" : ""}`}>
                {c.label}
              </Link>
            ))}
            {/* Radix (shadcn): fecha ao clicar fora, no Esc e anda pelo teclado.
                O <details> de antes só fechava clicando de novo no "Mais". */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger className={`${linkNav} group flex items-center gap-1 data-[state=open]:text-primary`}>
                Mais<ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={14} className="min-w-[240px] rounded-xl border-black/[0.06] bg-white p-1.5 shadow-lg">
                {CATEGORIAS_LOJA.slice(CATEGORIAS_LG).map((c, i) => {
                  const Icone = iconeCategoria(c.valor);
                  const soNoNotebook = CATEGORIAS_LG + i < CATEGORIAS_XL;
                  return (
                    <DropdownMenuItem key={c.valor} asChild className={`${itemMais} ${soNoNotebook ? "xl:hidden" : ""}`}>
                      <Link href={hrefCategoria(c.valor)}>
                        <Icone className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />{c.label}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator className="my-1 bg-black/[0.06]" />
                <DropdownMenuItem asChild className={itemMais}>
                  <Link href="/loja/trade-in"><Repeat className="h-4 w-4 text-muted-foreground" aria-hidden />Troque seu usado</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className={itemMais}>
                  <Link href="/loja/entrega"><Handshake className="h-4 w-4 text-muted-foreground" aria-hidden />Entrega em mãos</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <BuscaLoja />
          <Link href="/portal/login" className={botaoIcone} aria-label="Minha conta" title="Minha conta">
            <User className="h-5 w-5 text-foreground" aria-hidden />
          </Link>
          <Link
            href="/loja/carrinho"
            className={`relative ${botaoIcone}`}
            aria-label={totalItens > 0 ? `Carrinho, ${totalItens} ${totalItens === 1 ? "item" : "itens"}` : "Carrinho"}
          >
            <ShoppingBag className="h-5 w-5 text-foreground" aria-hidden />
            {totalItens > 0 && (
              <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-white">
                {totalItens}
              </span>
            )}
          </Link>

          {/* Celular: painel lateral (Sheet do shadcn) com trava de foco, Esc e
              toque fora pra fechar. Antes era uma lista que empurrava a página. */}
          <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" pill className="lg:hidden" aria-label="Abrir menu">
                <Menu className="h-5 w-5" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" aria-describedby={undefined} className="flex w-[86vw] max-w-sm flex-col overscroll-contain bg-white">
              <div className="flex h-16 shrink-0 items-center border-b border-black/[0.06] px-5">
                <SheetTitle className="font-display text-lg font-semibold tracking-tight text-foreground">Menu</SheetTitle>
              </div>
              <nav aria-label="Menu da loja" className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
                <Link
                  href="/loja/encontre-seu-iphone"
                  onClick={fechar}
                  className="mb-2 flex items-center gap-3 rounded-xl bg-primary/[0.06] px-3 py-3 text-[15px] font-semibold text-primary"
                >
                  <Sparkles className="h-5 w-5" aria-hidden />Encontre seu iPhone ideal
                </Link>
                {CATEGORIAS_LOJA.map((c) => {
                  const Icone = iconeCategoria(c.valor);
                  return (
                    <Link key={c.valor} href={hrefCategoria(c.valor)} onClick={fechar} className={itemCelular}>
                      <Icone className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />{c.label}
                    </Link>
                  );
                })}
                <div className="my-2 h-px bg-black/[0.06]" />
                <Link href="/loja/trade-in" onClick={fechar} className={itemCelular}>
                  <Repeat className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />Troque seu usado
                </Link>
                <Link href="/loja/entrega" onClick={fechar} className={itemCelular}>
                  <Handshake className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />Entrega em mãos (até 150 km)
                </Link>
                <Link href="/portal/login" onClick={fechar} className={itemCelular}>
                  <User className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />Minha conta
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
