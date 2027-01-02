"use client";

import Link from "next/link";
import { Smartphone, Scale, Check, Heart } from "lucide-react";
import { labelCategoria } from "./categorias";
import { useComparador, MAX_COMPARACAO_ITENS } from "./comparador-context";
import { useFavoritos } from "./favoritos-context";
import { BadgesProduto, PrecoComEconomia } from "./badges-e-economia";
import type { ProdutoLoja } from "@/types";
import { formatarReais, modeloBoletoPorNome } from "@/config/boleto";
import { Button } from "@/components/ui/button";

interface ProdutoCardProps {
  produto: ProdutoLoja;
  maisVendido?: boolean;
  ultimasUnidades?: boolean;
}

export function ProdutoCard({ produto, maisVendido, ultimasUnidades }: ProdutoCardProps) {
  // iPhone da tabela do boleto (lacrado ou seminovo) mostra a parcela mensal "a partir de".
  const boleto = produto.categoria === "iphone" || produto.categoria === "iphone_lacrado" ? modeloBoletoPorNome(produto.nome) : null;
  const { idsSelecionados, alternar, estaSelecionado } = useComparador();
  const { ehFavorito, alternar: alternarFavorito } = useFavoritos();
  const selecionado = estaSelecionado(produto.id);
  const favorito = ehFavorito(produto.id);
  const podeComparar = produto.categoria === "iphone" || produto.categoria === "android";
  const limiteAtingido = !selecionado && idsSelecionados.length >= MAX_COMPARACAO_ITENS;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:shadow-[0_12px_32px_-12px_rgba(16,24,40,0.15)]">
      <Button
        type="button" variant="ghost" size="icon" pill
        onClick={(e) => { e.preventDefault(); alternarFavorito(produto.id); }}
        title={favorito ? "Remover dos favoritos" : "Favoritar"}
        className={`absolute left-2.5 top-2.5 z-10 h-7 w-7 border bg-white/90 hover:bg-white/90 ${
          favorito ? "border-danger text-danger" : "border-black/[0.08] text-muted-foreground hover:border-danger/40"
        }`}
      >
        <Heart className="h-3.5 w-3.5" fill={favorito ? "currentColor" : "none"} />
      </Button>

      {podeComparar && (
        <Button
          type="button" variant="ghost" size="icon" pill
          onClick={(e) => { e.preventDefault(); alternar(produto.id); }}
          disabled={limiteAtingido}
          title={selecionado ? "Remover da comparação" : "Comparar"}
          className={`absolute right-2.5 top-2.5 z-10 h-7 w-7 border ${
            selecionado ? "border-primary bg-primary text-white hover:bg-primary" : "border-black/[0.08] bg-white/90 text-muted-foreground hover:border-primary/40 hover:bg-white/90"
          }`}
        >
          {selecionado ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
        </Button>
      )}

      <Link href={produto.slug ? `/loja/produto/${produto.slug}` : "#"} className="flex flex-col">
        <div className="flex aspect-square items-center justify-center overflow-hidden bg-white">
          {produto.fotos?.[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={produto.fotos[0]} alt={produto.nome} className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <Smartphone className="h-16 w-16 text-black/[0.08] transition-transform duration-500 group-hover:scale-110" strokeWidth={1} />
          )}
        </div>
        <div className="flex flex-col gap-1.5 p-4">
          <BadgesProduto selosManuais={produto.selos_manuais} maisVendido={maisVendido} ultimasUnidades={ultimasUnidades} />
          <span className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">{labelCategoria(produto.categoria)}</span>
          {/* Fase 250: `line-clamp-2` com altura mínima reservada — nome de seminovo
              costuma ser longo ("iPhone 13 Pro Max 256GB Grafite Seminovo Excelente")
              e sem isso cada card crescia até uma altura diferente, desalinhando a
              grade entre vizinhos (2 colunas no mobile). */}
          <span className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-foreground sm:text-base">{produto.nome}</span>
          {produto.preco_venda != null && (
            <>
              <span className="text-xs font-medium text-muted-foreground">A partir de</span>
              <PrecoComEconomia precoAtual={produto.preco_venda} precoAntigo={produto.preco_antigo} tamanho="compacto" />
              {/* Antes: "12x de" = preço do Pix ÷ 12, que não batia com a parcela real
                  do cartão mostrada no produto (taxas da maquininha). */}
              <span className="text-xs text-muted-foreground">ou em até 12x no cartão</span>
              {boleto && (
                <span className="mt-0.5 w-fit rounded-md bg-[#8EDB2C]/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#2f6b05]">
                  ou {formatarReais(boleto.aPartirDe)}/mês no boleto
                </span>
              )}
            </>
          )}
        </div>
      </Link>
    </div>
  );
}
