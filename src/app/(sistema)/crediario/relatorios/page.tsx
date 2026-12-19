import { redirect } from "next/navigation";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { createClient } from "@/lib/supabase/server";
import { Metrica, Painel } from "@/components/crediario-inteligente/ui";
import { carregarFinanceiro } from "@/services/crediario-inteligente/ci.service";
import { formatCurrency } from "@/utils";

export const metadata = { title: "Relatórios do crediário" };
export const dynamic = "force-dynamic";

const dataOk = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const CONTRATADOS = ["contrato_assinado", "aguardando_compra_aparelho", "aparelho_encomendado", "aparelho_recebido", "aguardando_retirada", "aguardando_entrega_usado", "venda_concluida"];

function contar<T>(lista: T[], chave: (x: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const x of lista) { const k = chave(x); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export default async function RelatoriosCrediarioPage({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string; vendedor?: string; modalidade?: string }> }) {
  const auth = await exigirCargo(["admin", "gerente"]);
  if (!auth.permitido) redirect("/crediario");
  const sp = await searchParams;
  const hoje = new Date();
  const de = dataOk(sp.de) ?? new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
  const ate = dataOk(sp.ate) ?? hoje.toISOString().slice(0, 10);
  const supabase = await createClient();
  let q = supabase.from("ci_atendimentos")
    .select("id, status, modalidade, vendedor_id, aparelho_descricao, condicao_snapshot, entrada_dinheiro, usado_valor, usado_recebido_em, parcelex_resultado, neoloc_resultado, contrato_status, aparelho_situacao, vendedor:usuarios!ci_atendimentos_vendedor_id_fkey(nome)")
    .gte("created_at", `${de}T00:00:00`).lte("created_at", `${ate}T23:59:59`);
  if (sp.vendedor && /^[0-9a-f-]{36}$/i.test(sp.vendedor)) q = q.eq("vendedor_id", sp.vendedor);
  if (sp.modalidade === "neoloc" || sp.modalidade === "parcelex") q = q.eq("modalidade", sp.modalidade);
  const [{ data, error }, { data: vendedores }] = await Promise.all([q, supabase.from("usuarios").select("id, nome").in("cargo", ["admin", "gerente", "vendedor"]).eq("status", "ativo").order("nome")]);
  if (error) throw new Error(error.message);
  const linhas = data ?? [];
  const fin = await carregarFinanceiro(linhas.map((l) => l.id));

  const aprovado = (l: (typeof linhas)[number]) => l.parcelex_resultado === "aprovado" || l.neoloc_resultado === "aprovado";
  const recusado = (l: (typeof linhas)[number]) => l.parcelex_resultado === "recusado" || l.neoloc_resultado === "recusado";
  const contratados = linhas.filter((l) => CONTRATADOS.includes(l.status));
  const concluidas = linhas.filter((l) => l.status === "venda_concluida");
  const totalContrato = (l: (typeof linhas)[number]) => { const c = l.condicao_snapshot as { entrada: number; parcelas: number; valor_parcela: number } | null; return c ? c.entrada + c.parcelas * c.valor_parcela : 0; };
  const ticket = contratados.length ? contratados.reduce((s, l) => s + totalContrato(l), 0) / contratados.length : 0;
  let entradasRecebidas = 0, recuperado = 0, antecipado = 0, investido = 0, recebidoParcelas = 0;
  for (const l of linhas) {
    const f = fin.get(l.id);
    if (!f) continue;
    if (CONTRATADOS.includes(l.status) && f.custo != null) investido += f.custo;
    for (const r of f.recebimentos) {
      if (!r.confirmado) continue;
      const liquido = r.valor_bruto - r.taxa;
      recuperado += liquido;
      if (r.natureza === "entrada_dinheiro") entradasRecebidas += liquido;
      if (r.natureza === "antecipacao") antecipado += liquido;
      if (r.natureza === "parcela" || r.natureza === "primeira_parcela" || r.natureza === "antecipacao") recebidoParcelas += r.valor_bruto;
    }
  }
  const parcelasContratadas = contratados.reduce((s, l) => { const c = l.condicao_snapshot as { parcelas: number; valor_parcela: number } | null; return s + (c ? c.parcelas * c.valor_parcela : 0); }, 0);
  // Só NeoLoc tem total de contrato na tabela; Parcelex não entra (o valor é da plataforma).
  const margens = contratados.flatMap((l) => {
    const custo = fin.get(l.id)?.custo;
    const total = totalContrato(l);
    return custo != null && total > 0 ? [{ aparelho: l.aparelho_descricao ?? "—", margem: total - custo }] : [];
  });
  const porModalidade = (m: string) => ({ aprov: linhas.filter((l) => l.modalidade === m && aprovado(l)).length, recus: linhas.filter((l) => l.modalidade === m && recusado(l)).length });
  const vendasPorVendedor = contar(concluidas, (l) => (l.vendedor as unknown as { nome: string } | null)?.nome);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Relatórios</h1>
      <form className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-card p-3 text-sm">
        <label className="flex flex-col gap-1">De<input type="date" name="de" defaultValue={de} className="h-9 rounded-md border border-input px-2" /></label>
        <label className="flex flex-col gap-1">Até<input type="date" name="ate" defaultValue={ate} className="h-9 rounded-md border border-input px-2" /></label>
        <label className="flex flex-col gap-1">Vendedor<select name="vendedor" defaultValue={sp.vendedor ?? ""} className="h-9 rounded-md border border-input px-2"><option value="">Todos</option>{(vendedores ?? []).map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</select></label>
        <label className="flex flex-col gap-1">Modalidade<select name="modalidade" defaultValue={sp.modalidade ?? ""} className="h-9 rounded-md border border-input px-2"><option value="">Todas</option><option value="neoloc">NeoLoc</option><option value="parcelex">Parcelex</option></select></label>
        <button className="h-9 rounded-md bg-foreground px-3 font-medium text-background">Filtrar</button>
      </form>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metrica rotulo="Simulações" valor={String(linhas.length)} />
        <Metrica rotulo="Conversão (vendas/simulações)" valor={linhas.length ? `${Math.round((concluidas.length / linhas.length) * 100)}%` : "—"} />
        <Metrica rotulo="Ticket médio (contratos)" valor={formatCurrency(ticket)} />
        <Metrica rotulo="Vendas concluídas" valor={String(concluidas.length)} tom="bom" />
        <Metrica rotulo="Aprovações / recusas NeoLoc" valor={`${porModalidade("neoloc").aprov} / ${porModalidade("neoloc").recus}`} />
        <Metrica rotulo="Aprovações / recusas Parcelex" valor={`${porModalidade("parcelex").aprov} / ${porModalidade("parcelex").recus}`} />
        <Metrica rotulo="Entradas recebidas" valor={formatCurrency(entradasRecebidas)} />
        <Metrica rotulo="Usados recebidos" valor={formatCurrency(linhas.filter((l) => l.usado_recebido_em).reduce((s, l) => s + Number(l.usado_valor), 0))} />
        <Metrica rotulo="Capital investido" valor={formatCurrency(investido)} />
        <Metrica rotulo="Capital recuperado" valor={formatCurrency(recuperado)} />
        <Metrica rotulo="Antecipações (líquido)" valor={formatCurrency(antecipado)} />
        <Metrica rotulo="Parcelas futuras" valor={formatCurrency(Math.max(0, parcelasContratadas - recebidoParcelas))} detalhe="Contratado − já recebido" />
        <Metrica rotulo="Encomendas pendentes" valor={String(linhas.filter((l) => l.aparelho_situacao === "encomendado" || l.aparelho_situacao === "aguardando_fornecedor").length)} />
        <Metrica rotulo="Contratos pendentes" valor={String(linhas.filter((l) => aprovado(l) && l.contrato_status !== "assinado" && l.status !== "cancelado").length)} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Painel titulo="Modelos mais procurados"><Ranking itens={contar(linhas, (l) => l.aparelho_descricao)} /></Painel>
        <Painel titulo="Modelos mais contratados"><Ranking itens={contar(contratados, (l) => l.aparelho_descricao)} /></Painel>
        <Painel titulo="Vendas por vendedor"><Ranking itens={vendasPorVendedor} /></Painel>
      </div>
      <Painel titulo="Margem bruta estimada por aparelho (total do contrato − custo real)">
        {margens.length === 0 ? <p className="text-sm text-muted-foreground">Informe o custo real nas contratações para ver a margem.</p> : (
          <ul className="divide-y divide-border text-sm">{margens.map((m, i) => <li key={i} className="flex justify-between py-1.5"><span>{m.aparelho}</span><span className="tabular-nums">{formatCurrency(m.margem!)}</span></li>)}</ul>
        )}
      </Painel>
      <p className="text-xs text-muted-foreground">Inadimplência: o controle de parcelas pagas mês a mês do Crediário Inteligente ainda não existe (as parcelas ficam com a NeoLoc/Parcelex); por isso não há índice de inadimplência aqui. A carteira do crediário próprio tem o seu em “Carteira”.</p>
    </div>
  );
}

function Ranking({ itens }: { itens: [string, number][] }) {
  if (itens.length === 0) return <p className="text-sm text-muted-foreground">Sem dados no período.</p>;
  return <ol className="flex flex-col gap-1 text-sm">{itens.slice(0, 8).map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span className="truncate">{k}</span><span className="tabular-nums text-muted-foreground">{v}</span></li>)}</ol>;
}
