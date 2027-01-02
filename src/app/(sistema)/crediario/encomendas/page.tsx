import Link from "next/link";
import { Painel, StatusBadge } from "@/components/crediario-inteligente/ui";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/utils";

export const metadata = { title: "Aparelhos encomendados" };
export const dynamic = "force-dynamic";

const SITUACAO: Record<string, string> = { em_estoque: "Em estoque", reservado: "Reservado", aguardando_fornecedor: "Aguardando fornecedor", encomendado: "Encomendado", recebido: "Chegou na loja", entregue: "Entregue" };

export default async function EncomendasCrediarioPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("ci_atendimentos")
    .select("id, numero, status, aparelho_descricao, aparelho_situacao, fornecedor, pedido_em, previsao_chegada, encomenda_obs, cliente:clientes(nome), responsavel:usuarios!ci_atendimentos_encomenda_responsavel_id_fkey(nome)")
    .in("aparelho_situacao", ["aguardando_fornecedor", "encomendado", "recebido", "reservado"])
    .not("status", "in", "(cancelado,venda_concluida)")
    .order("previsao_chegada", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  const hoje = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Aparelhos encomendados</h1>
      <Painel titulo={`Encomendas e reservas (${data?.length ?? 0})`}>
        {!data?.length ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma encomenda em aberto.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Cliente</th><th className="p-2">Aparelho</th><th className="p-2">Fornecedor</th><th className="p-2">Pedido</th><th className="p-2">Previsão</th><th className="p-2">Situação</th><th className="p-2">Responsável</th><th className="p-2">Etapa</th></tr></thead>
              <tbody>
                {data.map((e) => {
                  const atrasado = e.previsao_chegada && e.previsao_chegada < hoje && e.aparelho_situacao !== "recebido";
                  return (
                    <tr key={e.id} className="border-t border-border">
                      <td className="p-2"><Link href={`/crediario/atendimentos/${e.id}`} className="font-medium text-primary hover:underline">{(e.cliente as unknown as { nome: string } | null)?.nome ?? `nº ${e.numero}`}</Link></td>
                      <td className="p-2">{e.aparelho_descricao ?? "—"}{e.encomenda_obs && <span className="block text-xs text-muted-foreground">{e.encomenda_obs}</span>}</td>
                      <td className="p-2">{e.fornecedor ?? "—"}</td>
                      <td className="p-2 whitespace-nowrap">{e.pedido_em ? formatDate(e.pedido_em) : "—"}</td>
                      <td className={`p-2 whitespace-nowrap ${atrasado ? "font-semibold text-danger" : ""}`}>{e.previsao_chegada ? formatDate(e.previsao_chegada) : "A confirmar"}{atrasado ? " (atrasado)" : ""}</td>
                      <td className="p-2">{SITUACAO[e.aparelho_situacao ?? ""] ?? "—"}</td>
                      <td className="p-2 text-muted-foreground">{(e.responsavel as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                      <td className="p-2"><StatusBadge status={e.status} /></td>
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
