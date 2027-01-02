import type { ReactNode } from "react";
import { MetaPixelScript } from "@/components/loja/meta-pixel-script";
import { LojaTrackingProvider } from "@/components/loja/loja-tracking-provider";
import { PlanoMensalProvider } from "@/components/loja/plano-mensal-context";
import { carregarTabelaPlanoSeguro } from "@/services/loja/plano-mensal.service";

/**
 * Funis de captação (tráfego pago Instagram/Facebook). Rotas públicas na
 * raiz do domínio (neotecbrasil.com/iphone-boleto...), sem o cabeçalho da
 * loja pra não tirar o foco — mas com o MESMO Pixel e o mesmo rastreamento
 * de sessão/UTM da loja.
 */
export default async function FunisLayout({ children }: { children: ReactNode }) {
  const tabelaPlano = await carregarTabelaPlanoSeguro();
  return (
    <PlanoMensalProvider tabela={tabelaPlano}>
      <MetaPixelScript />
      <LojaTrackingProvider />
      {children}
    </PlanoMensalProvider>
  );
}
