import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { createClient } from "@/lib/supabase/server";
import { AparelhosEditor, type AparelhoLinha, type CondicaoLinha } from "@/components/crediario-inteligente/aparelhos-editor";
import { carregarCustos } from "@/services/crediario-inteligente/ci.service";

export const metadata = { title: "Aparelhos e condições" };
export const dynamic = "force-dynamic";

export default async function AparelhosCrediarioPage() {
  const auth = await exigirCargo(["admin", "gerente", "vendedor"]);
  const ehGestao = auth.permitido && (auth.cargo === "admin" || auth.cargo === "gerente");
  const supabase = await createClient();
  const [ap, co, custos] = await Promise.all([
    supabase.from("ci_aparelhos").select("*").order("modelo").order("armazenamento"),
    supabase.from("ci_condicoes").select("*").order("entrada"),
    ehGestao ? carregarCustos() : Promise.resolve(new Map()),
  ]);
  if (ap.error) throw new Error(ap.error.message);
  if (co.error) throw new Error(co.error.message);
  const aparelhos: AparelhoLinha[] = (ap.data ?? []).map((a) => ({
    id: a.id, tipo: a.tipo, modelo: a.modelo, armazenamento: a.armazenamento, cor: a.cor, condicao: a.condicao, bateria: a.bateria_saude, disponibilidade: a.disponibilidade,
    prazoReposicaoDias: a.prazo_reposicao_dias, garantia: a.garantia, precoVenda: a.preco_venda != null ? Number(a.preco_venda) : null, observacoes: a.observacoes, ativo: a.ativo,
    custo: custos.get(a.id) ?? null,
  }));
  const condicoes: CondicaoLinha[] = (co.data ?? []).map((c) => ({ id: c.id, modelo: c.modelo, modalidade: c.modalidade, entrada: Number(c.entrada), parcelas: c.parcelas, valorParcela: Number(c.valor_parcela), ativo: c.ativo }));
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Aparelhos e condições</h1>
        <p className="text-sm text-muted-foreground">Custos são referência de compra, não preço de venda. Aparelho com peça trocada fica separado do original.</p>
      </div>
      <AparelhosEditor aparelhos={aparelhos} condicoes={condicoes} ehGestao={ehGestao} ehAdmin={auth.permitido && auth.cargo === "admin"} />
    </div>
  );
}
