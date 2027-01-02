import { notFound } from "next/navigation";
import { buscarExtratoPublico } from "@/services/investidores/investidor-link.service";
import { montarExtrato, preverMes } from "@/utils/investidor-extrato";
import {
  ResumoExtratoCards, ExtratoInvestidor, VendasInvestidor, RetornosPorMes, TelefonesInvestidor, PrevisaoDoMes,
} from "@/components/investidores/extrato-investidor";

export const metadata = { title: "Seu investimento — Neotec", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Página pública (sem login, Fase 289): extrato do investidor pelo link com token. Só leitura. */
export default async function MeuInvestimentoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const dados = await buscarExtratoPublico(token);
  if (!dados) notFound();

  const extrato = montarExtrato(dados.movimentos);
  const vendidas = dados.vendas.filter((v) => v.status !== "em_estoque");
  const telefones = dados.vendas.filter((v) => v.status === "em_estoque");
  const lucroVendas = vendidas.reduce((t, v) => t + Number(v.lucro_investidor), 0);
  const primeiroNome = dados.nome.split(" ")[0];

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 bg-secondary/30 p-4 sm:p-8">
      <div>
        <p className="text-sm font-semibold tracking-wide text-foreground">NEOTEC</p>
        <h1 className="font-display text-xl font-semibold capitalize text-foreground">Olá, {primeiroNome}</h1>
        <p className="text-sm text-muted-foreground">Seu resumo como investidor Neotec</p>
      </div>

      <ResumoExtratoCards extrato={extrato} lucroVendas={lucroVendas} />
      <PrevisaoDoMes previsao={preverMes(extrato, telefones.length)} />
      <TelefonesInvestidor telefones={telefones} capitalAtual={extrato.capitalAtual} />
      <RetornosPorMes extrato={extrato} />
      <ExtratoInvestidor extrato={extrato} />
      <VendasInvestidor vendas={vendidas} />
    </main>
  );
}
