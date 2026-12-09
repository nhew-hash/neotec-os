import { PdvCart } from "@/components/vendas/pdv-cart";
import { listarClientes } from "@/services/clientes/clientes.service";
import { listarProdutos, listarAparelhos } from "@/services/estoque/estoque.service";
import { listarIndicadoresAtivos } from "@/services/indicacoes/indicacoes.service";
import { buscarConfigPrecificacao, listarTaxasParcelamento } from "@/services/precificacao/config-precificacao.service";

export default async function PdvPage() {
  const [clientes, produtos, aparelhos, indicadores, config, taxas] = await Promise.all([
    listarClientes(), listarProdutos(), listarAparelhos(), listarIndicadoresAtivos(),
    buscarConfigPrecificacao().catch(() => null), listarTaxasParcelamento().catch(() => []),
  ]);
  const precificacao = {
    modoJuros: config?.modo_juros ?? ("repassar_juros" as const),
    descontoPixPercentual: config?.desconto_pix_percentual ?? 0,
    parcelasSemJurosAte: config?.parcelas_sem_juros_ate ?? null,
    taxas: taxas.filter((t) => t.ativo).map((t) => ({ parcela: t.parcela, taxaPercentual: Number(t.taxa_percentual) })),
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-foreground">Nova venda</h1>
        <p className="text-sm text-muted-foreground">Busca aparelhos e produtos, adiciona ao carrinho e finaliza</p>
      </div>
      <PdvCart clientes={clientes} produtos={produtos} aparelhos={aparelhos} indicadores={indicadores} precificacao={precificacao} />
    </div>
  );
}
