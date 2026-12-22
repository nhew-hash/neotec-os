import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { montarExtrato, preverMes } from "@/utils/investidor-extrato";
import { ResumoExtratoCards, ExtratoInvestidor, VendasInvestidor, RetornosPorMes, TelefonesInvestidor, PrevisaoDoMes } from "@/components/investidores/extrato-investidor";
import type { InvestidorMovimento, InvestidorVenda } from "@/types";

/**
 * Painel do investidor logado — só o próprio extrato (entradas e saídas),
 * as vendas feitas com o dinheiro dele e os próprios aparelhos em estoque.
 * RLS (Fase 186/287) já garante que as consultas abaixo só retornam dado desse investidor específico, mas
 * a página também confirma o cargo antes de renderizar, por clareza.
 */
export default async function InvestidorPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase.from("usuarios").select("cargo, investidor_id").eq("id", user.id).maybeSingle();
  if (perfil?.cargo !== "investidor" || !perfil.investidor_id) redirect("/login");

  const [{ data: resumo }, { data: aparelhos }, { data: movimentos }, { data: vendas }] = await Promise.all([
    supabase.from("vw_investidor_resumo").select("nome").eq("investidor_id", perfil.investidor_id).maybeSingle(),
    supabase.from("aparelhos").select("id, imei, cor, memoria, condicao, status, produto:produtos(nome)").eq("investidor_id", perfil.investidor_id).neq("status", "vendido").order("data_entrada", { ascending: false }),
    supabase.from("investidor_movimentos").select("*").eq("investidor_id", perfil.investidor_id).order("data", { ascending: false }),
    supabase.from("investidor_vendas").select("*").eq("investidor_id", perfil.investidor_id).order("data", { ascending: false }),
  ]);
  const extrato = montarExtrato((movimentos ?? []) as InvestidorMovimento[]);
  const todas = (vendas ?? []) as InvestidorVenda[];
  const listaVendas = todas.filter((v) => v.status !== "em_estoque");
  const telefones = todas.filter((v) => v.status === "em_estoque");
  const lucroVendas = listaVendas.reduce((t, v) => t + Number(v.lucro_investidor), 0);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <div>
        <h1 className="font-display text-xl font-semibold text-foreground">Olá, {resumo?.nome ?? "investidor"} 👋</h1>
        <p className="text-sm text-muted-foreground">Seu resumo como investidor Neotec</p>
      </div>

      <ResumoExtratoCards extrato={extrato} lucroVendas={lucroVendas} />

      <PrevisaoDoMes previsao={preverMes(extrato, telefones.length)} />
      <TelefonesInvestidor telefones={telefones} capitalAtual={extrato.capitalAtual} />

      <RetornosPorMes extrato={extrato} />

      <ExtratoInvestidor extrato={extrato} />

      <VendasInvestidor vendas={listaVendas} />

      <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Seus aparelhos no estoque</h2>
        {(aparelhos ?? []).length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">Nenhum aparelho seu em estoque no momento.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {(aparelhos ?? []).map((a) => {
              const produto = a.produto as unknown as { nome: string } | null;
              return (
                <div key={a.id} className="flex items-center justify-between rounded-xl bg-secondary/40 px-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-foreground">{produto?.nome ?? "—"} {a.cor && `· ${a.cor}`} {a.memoria && `· ${a.memoria}`}</p>
                    <p className="text-xs text-muted-foreground">{a.condicao === "novo" ? "Lacrado" : "Seminovo"} · IMEI {a.imei}</p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{a.status}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
