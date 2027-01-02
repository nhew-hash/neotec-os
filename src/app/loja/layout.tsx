import type { ReactNode } from "react";
import { CarrinhoProvider } from "@/components/loja/carrinho-context";
import { ComparadorProvider } from "@/components/loja/comparador-context";
import { FavoritosProvider } from "@/components/loja/favoritos-context";
import { VistosRecentesProvider } from "@/components/loja/vistos-recentes-context";
import { LojaHeader } from "@/components/loja/loja-header";
import { LojaFooter } from "@/components/loja/loja-footer";
import { BarraComparacao } from "@/components/loja/barra-comparacao";
import { BotaoWhatsappFlutuante } from "@/components/loja/botao-whatsapp-flutuante";
import { BarraTopoRotativa } from "@/components/loja/barra-topo-rotativa";
import { LojaTrackingProvider } from "@/components/loja/loja-tracking-provider";
import { MetaPixelScript } from "@/components/loja/meta-pixel-script";
import { listarBarraTopoPublico } from "@/services/marketing/marketing-publico.service";
import { PlanoMensalProvider } from "@/components/loja/plano-mensal-context";
import { carregarTabelaPlanoSeguro } from "@/services/loja/plano-mensal.service";

import { buscarConfigSeo } from "@/services/loja-admin/central-loja.service";

export async function generateMetadata() {
  const config = await buscarConfigSeo().catch(() => null);
  return {
    title: config?.titulo_padrao || "Neotec — iPhone, Mac, iPad e acessórios em Araguari",
    description: config?.descricao_padrao || "Loja Neotec: iPhone, iPad, Apple Watch e acessórios, novos e seminovos, com garantia. Assistência técnica especializada.",
  };
}

/**
 * Rota pública, fora do grupo (sistema) — não passa pelo middleware de
 * autenticação. Identidade visual própria, deliberadamente diferente
 * tanto do sistema interno (ferramenta de precisão) quanto do portal de
 * acompanhamento de OS (acolhedor/suporte) — aqui é loja de verdade,
 * confiante, produto em primeiro plano.
 */
export default async function LojaLayout({ children }: { children: ReactNode }) {
  const [barraTopoItens, tabelaPlano] = await Promise.all([listarBarraTopoPublico(), carregarTabelaPlanoSeguro()]);

  return (
    <PlanoMensalProvider tabela={tabelaPlano}>
    <CarrinhoProvider>
      <ComparadorProvider>
        <FavoritosProvider>
          <VistosRecentesProvider>
            <div className="loja flex min-h-screen flex-col bg-white">
              <a
                href="#conteudo"
                className="sr-only z-50 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
              >
                Pular para o conteúdo
              </a>
              <MetaPixelScript />
              <LojaTrackingProvider />
              <BarraTopoRotativa itens={barraTopoItens} />
              <LojaHeader />
              <main id="conteudo" tabIndex={-1} className="flex-1 outline-none">{children}</main>
              <LojaFooter />
              <BarraComparacao />
              <BotaoWhatsappFlutuante />
            </div>
          </VistosRecentesProvider>
        </FavoritosProvider>
      </ComparadorProvider>
    </CarrinhoProvider>
    </PlanoMensalProvider>
  );
}
