import { notFound } from "next/navigation";
import {
  buscarInvestidorPorId, buscarResumoInvestidor, listarMovimentosPorInvestidor,
  listarAparelhosPorInvestidor, listarAparelhosSemInvestidor, listarVendasPorInvestidor,
} from "@/services/investidores/investidores.service";
import { MovimentoInvestidorForm, VincularAparelhoForm, VendaInvestidorForm, ExcluirVendaButton, LinkInvestidorCard } from "@/components/investidores/investidor-components";
import { ResumoExtratoCards, ExtratoInvestidor, VendasInvestidor, RetornosPorMes, TelefonesInvestidor } from "@/components/investidores/extrato-investidor";
import { montarExtrato } from "@/utils/investidor-extrato";
import { CriarAcessoButton } from "@/components/acesso-externo/criar-acesso-button";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils";

export default async function InvestidorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const investidor = await buscarInvestidorPorId(id);
  if (!investidor) notFound();

  const supabase = await createClient();
  const [resumo, movimentos, aparelhos, aparelhosDisponiveis, vendas, { data: acessoExistente }] = await Promise.all([
    buscarResumoInvestidor(id), listarMovimentosPorInvestidor(id), listarAparelhosPorInvestidor(id), listarAparelhosSemInvestidor(),
    listarVendasPorInvestidor(id),
    supabase.from("usuarios").select("id").eq("investidor_id", id).maybeSingle(),
  ]);
  const extrato = montarExtrato(movimentos);
  const vendidas = vendas.filter((v) => v.status !== "em_estoque");
  const telefones = vendas.filter((v) => v.status === "em_estoque");
  const lucroVendas = vendidas.reduce((t, v) => t + Number(v.lucro_investidor), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl font-semibold text-foreground">{investidor.nome}</h1>
        <CriarAcessoButton tipo="investidor" registroId={id} temAcesso={!!acessoExistente} />
      </div>

      <ResumoExtratoCards extrato={extrato} lucroVendas={lucroVendas} />
      {resumo && (
        <p className="-mt-3 text-xs text-muted-foreground">
          Aplicado em estoque {formatCurrency(resumo.capital_aplicado)} · livre {formatCurrency(resumo.capital_livre)} · {vendidas.length} venda(s) registradas
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader><CardTitle>Aparelhos aplicados</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {aparelhos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum aparelho vinculado ainda.</p>}
              {aparelhos.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-md border border-border p-2 text-sm">
                  <span className="font-mono text-xs">{a.imei}</span>
                  <Badge>{a.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <TelefonesInvestidor telefones={telefones} capitalAtual={extrato.capitalAtual} acao={(v) => <ExcluirVendaButton vendaId={v.id} investidorId={id} />} />
          <RetornosPorMes extrato={extrato} />
          <ExtratoInvestidor extrato={extrato} />
          <VendasInvestidor vendas={vendidas} acao={(v) => <ExcluirVendaButton vendaId={v.id} investidorId={id} />} />
        </div>

        <div className="flex h-fit flex-col gap-6">
          <Card>
            <CardHeader><CardTitle>Link aberto do investidor</CardTitle></CardHeader>
            <CardContent><LinkInvestidorCard investidorId={id} token={investidor.link_token ?? null} /></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Novo movimento</CardTitle></CardHeader>
            <CardContent><MovimentoInvestidorForm investidorId={id} /></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Registrar venda</CardTitle></CardHeader>
            <CardContent><VendaInvestidorForm investidorId={id} /></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Vincular aparelho existente</CardTitle></CardHeader>
            <CardContent><VincularAparelhoForm investidorId={id} aparelhosDisponiveis={aparelhosDisponiveis} /></CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
