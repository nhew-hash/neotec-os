"use client";

import { useState, type ReactNode } from "react";
import { AdicionarAoCarrinho } from "./adicionar-ao-carrinho";
import { GaleriaFotos } from "./galeria-fotos";
import type { ProdutoLoja, AparelhoDisponivelLoja } from "@/types";
import type { EncomendaLoja } from "@/services/loja/loja-publica.service";

/**
 * Junta a imagem grande + o seletor de unidade, porque a imagem
 * precisa reagir à unidade escolhida — sem isso, ficava estática
 * (sempre a primeira foto do produto, ignorando qual aparelho
 * específico o cliente selecionou). Prioridade: foto real do
 * aparelho escolhido primeiro, foto geral do produto como fallback —
 * como pedido ("fotos reais do aparelho, depois as imagens oficiais
 * do modelo"). `conteudoAntes`/`conteudoDepois` recebem o resto da
 * coluna direita (título, badges, descrição, selos etc).
 */
export function ProdutoPdpCliente({
  produto, aparelhosDisponiveis: aparelhosRecebidos, pixDescontoPercentual, conteudoAntes, conteudoDepois, encomendas = [],
}: {
  encomendas?: EncomendaLoja[];
  produto: ProdutoLoja;
  aparelhosDisponiveis: AparelhoDisponivelLoja[];
  pixDescontoPercentual: number;
  conteudoAntes: ReactNode;
  conteudoDepois: ReactNode;
}) {
  // Mais barato primeiro: o card diz "a partir de R$ X" e a página abria
  // com a unidade mais cara já selecionada (ex.: 2.950 em vez de 2.599).
  // Fase 278: o que está NA LOJA (pronta entrega) vem antes do que está no fornecedor.
  const aparelhosDisponiveis = [...aparelhosRecebidos].sort(
    (a, b) =>
      Number(Boolean(b.na_loja)) - Number(Boolean(a.na_loja)) ||
      (a.preco_venda ?? Number.POSITIVE_INFINITY) - (b.preco_venda ?? Number.POSITIVE_INFINITY)
  );
  const fotosIniciais = aparelhosDisponiveis[0]?.fotos?.length ? aparelhosDisponiveis[0].fotos : produto.fotos;
  const [fotosAtuais, setFotosAtuais] = useState<string[]>(fotosIniciais ?? []);

  function handleAparelhoChange(aparelhoId: string | null) {
    const aparelho = aparelhosDisponiveis.find((a) => a.id === aparelhoId);
    const fotos = aparelho?.fotos?.length ? aparelho.fotos : produto.fotos;
    setFotosAtuais(fotos ?? []);
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
      <div className="lg:sticky lg:top-24 lg:h-fit">
        <GaleriaFotos fotos={fotosAtuais} alt={produto.nome} />
      </div>

      <div className="flex flex-col gap-4">
        {conteudoAntes}
        <AdicionarAoCarrinho
          produto={produto}
          aparelhosDisponiveis={aparelhosDisponiveis}
          pixDescontoPercentual={pixDescontoPercentual}
          onAparelhoChange={handleAparelhoChange}
          encomendas={encomendas}
        />
        {conteudoDepois}
      </div>
    </div>
  );
}
