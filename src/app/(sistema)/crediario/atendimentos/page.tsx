import Link from "next/link";
import { Painel, StatusBadge } from "@/components/crediario-inteligente/ui";
import { listarAtendimentos } from "@/services/crediario-inteligente/ci.service";
import type { StatusAtendimento } from "@/services/crediario-inteligente/regras";
import { cn } from "@/lib/utils";
import { formatCurrency, formatDateTime } from "@/utils";

export const metadata = { title: "Atendimentos do crediário" };
export const dynamic = "force-dynamic";

const ABAS: { id: string; rotulo: string; status?: StatusAtendimento[] }[] = [
  { id: "andamento", rotulo: "Em andamento", status: ["atendimento_iniciado", "cadastro_incompleto", "aguardando_escolha_proposta", "simulacao_concluida", "aguardando_autorizacao", "analise_em_andamento", "aguardando_escolha_modalidade"] },
  { id: "analise", rotulo: "Análises de crédito", status: ["aguardando_autorizacao", "analise_em_andamento"] },
  { id: "aprovadas", rotulo: "Aprovadas", status: ["aprovado", "aguardando_pagamento", "aguardando_assinatura"] },
  { id: "contratos", rotulo: "Contratos", status: ["aguardando_assinatura", "contrato_assinado", "aguardando_compra_aparelho", "aparelho_encomendado", "aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado"] },
  { id: "entregas", rotulo: "Entregas pendentes", status: ["aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado"] },
  { id: "concluidas", rotulo: "Concluídas", status: ["venda_concluida"] },
  { id: "encerradas", rotulo: "Recusadas/canceladas", status: ["recusado", "cancelado"] },
  { id: "todos", rotulo: "Todos" },
];

export default async function AtendimentosPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba = "andamento" } = await searchParams;
  const atual = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  const lista = await listarAtendimentos({ status: atual.status });
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Atendimentos</h1>
      <div className="neotec-scroll-x -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="tablist">
        {ABAS.map((a) => (
          <Link key={a.id} href={`/crediario/atendimentos?aba=${a.id}`} role="tab" aria-selected={a.id === atual.id}
            className={cn("h-8 shrink-0 rounded-full border px-3 text-sm leading-8", a.id === atual.id ? "border-foreground bg-foreground text-background" : "border-border hover:bg-secondary")}>{a.rotulo}</Link>
        ))}
      </div>
      <Painel titulo={`${atual.rotulo} (${lista.length})`}>
        {lista.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nada por aqui.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Nº</th><th className="p-2">Cliente</th><th className="p-2">Aparelho</th><th className="p-2">Entrada</th><th className="p-2">Etapa</th><th className="p-2">Vendedor</th><th className="p-2">Atualizado</th></tr></thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.id} className="border-t border-border hover:bg-secondary/40">
                    <td className="p-2 tabular-nums text-muted-foreground">{a.numero}</td>
                    <td className="p-2"><Link href={`/crediario/atendimentos/${a.id}`} className="font-medium text-primary hover:underline">{a.cliente?.nome ?? "Cliente"}</Link></td>
                    <td className="p-2">{a.aparelho_descricao ?? <span className="text-muted-foreground">—</span>}{a.modalidade && <span className="ml-1 text-xs text-muted-foreground">({a.modalidade === "neoloc" ? "NeoLoc" : "Parcelex"})</span>}</td>
                    <td className="p-2 tabular-nums">{formatCurrency(Number(a.entrada_dinheiro) + Number(a.usado_valor))}</td>
                    <td className="p-2"><StatusBadge status={a.status} /></td>
                    <td className="p-2 text-muted-foreground">{a.vendedor?.nome ?? "—"}</td>
                    <td className="p-2 whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(a.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </div>
  );
}
