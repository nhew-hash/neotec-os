import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { Metrica, Painel, StatusBadge } from "@/components/crediario-inteligente/ui";
import { carregarFinanceiro, listarAtendimentos } from "@/services/crediario-inteligente/ci.service";
import { ROTULO_RECUPERACAO } from "@/services/crediario-inteligente/regras";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils";

export const metadata = { title: "Financeiro do crediário" };
export const dynamic = "force-dynamic";

export default async function FinanceiroCrediarioPage() {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) redirect("/crediario");
  const [atendimentos, fin] = await Promise.all([
    listarAtendimentos({ status: ["aprovado", "aguardando_pagamento", "aguardando_assinatura", "contrato_assinado", "aguardando_compra_aparelho", "aparelho_encomendado", "aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado", "venda_concluida"], limite: 500 }),
    carregarFinanceiro(),
  ]);
  const linhas = atendimentos.map((a) => ({ a, f: fin.get(a.id) ?? null }));
  const comCusto = linhas.filter((l) => l.f?.recuperacao);
  const soma = (fn: (l: (typeof linhas)[number]) => number) => linhas.reduce((s, l) => s + fn(l), 0);
  const investido = soma((l) => l.f?.custo ?? 0);
  const recuperado = soma((l) => l.f?.recuperacao?.recebido ?? 0);
  const previsto = soma((l) => l.f?.recuperacao?.previsto ?? 0);
  const contagem = { ideal: 0, aceitavel: 0, atencao: 0 };
  for (const l of comCusto) contagem[l.f!.recuperacao!.classe]++;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Financeiro e recuperação do capital</h1>
        <p className="text-sm text-muted-foreground">Recuperação = entrada em dinheiro + líquido das antecipações + outros valores <strong>confirmados</strong>. Previsão não conta como recebido. Indicador interno: não muda o que se oferece ao cliente.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metrica rotulo="Capital investido" valor={formatCurrency(investido)} />
        <Metrica rotulo="Recuperado (confirmado)" valor={formatCurrency(recuperado)} tom="bom" />
        <Metrica rotulo="Previsto a receber" valor={formatCurrency(previsto)} />
        <Metrica rotulo="Ideal · Aceitável · Atenção" valor={`${contagem.ideal} · ${contagem.aceitavel} · ${contagem.atencao}`} tom={contagem.atencao > 0 ? "alerta" : undefined} />
      </div>
      <Painel titulo="Por contratação">
        {linhas.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma contratação aprovada ainda.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Cliente</th><th className="p-2">Aparelho</th><th className="p-2">Custo real</th><th className="p-2">Recuperado</th><th className="p-2">Falta</th><th className="p-2">Previsto</th><th className="p-2">Classificação</th><th className="p-2">Etapa</th></tr></thead>
              <tbody>
                {linhas.map(({ a, f }) => {
                  const r = f?.recuperacao;
                  return (
                    <tr key={a.id} className="border-t border-border">
                      <td className="p-2"><Link href={`/crediario/atendimentos/${a.id}`} className="font-medium text-primary hover:underline">{a.cliente?.nome ?? `nº ${a.numero}`}</Link></td>
                      <td className="p-2">{a.aparelho_descricao ?? "—"}</td>
                      <td className="p-2 tabular-nums">{f?.custo != null ? formatCurrency(f.custo) : <span className="text-warning-text">Informar</span>}</td>
                      <td className="p-2 tabular-nums">{r ? `${formatCurrency(r.recebido)} (${r.percentual}%)` : "—"}</td>
                      <td className="p-2 tabular-nums">{r ? formatCurrency(r.falta) : "—"}</td>
                      <td className="p-2 tabular-nums text-muted-foreground">{r && r.previsto > 0 ? formatCurrency(r.previsto) : "—"}</td>
                      <td className="p-2">{r ? <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", r.classe === "ideal" ? "bg-success-soft text-success-text" : r.classe === "aceitavel" ? "bg-warning-soft text-warning-text" : "bg-danger-soft text-danger")}>{ROTULO_RECUPERACAO[r.classe]}</span> : "—"}</td>
                      <td className="p-2"><StatusBadge status={a.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </div>
  );
}
