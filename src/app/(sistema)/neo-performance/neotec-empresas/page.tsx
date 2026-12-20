import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { INSTITUICOES_NEOTEC_EMPRESAS } from "@/config/neotec-empresas";
import { obterPainelNeotecEmpresas } from "@/services/marketing/neotec-empresas.service";
import type { LinhaPainel } from "@/services/marketing/neotec-empresas.painel";
import { formatCurrency } from "@/utils/format";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  novo: "Novo", qualificado: "Qualificado", aguardando_contato: "Aguardando contato", visita_agendada: "Visita agendada",
  compareceu: "Compareceu", negociacao: "Negociação", venda: "Venda", perdido: "Perdido",
};
const VINCULO: Record<string, string> = { trabalho: "Trabalha", estudo: "Estuda", ambos: "Trabalha e estuda", outro: "Outro" };

function hojeSP(deslocDias = 0) {
  const d = new Date(Date.now() - 3 * 3600_000 + deslocDias * 86_400_000);
  return d.toISOString().slice(0, 10);
}
const dataValida = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const dinheiro = (v: number | null) => (v == null ? "—" : formatCurrency(v));
const num = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR"));
const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);

const COLUNAS: { titulo: string; valor: (l: LinhaPainel) => string }[] = [
  { titulo: "Investimento", valor: (l) => dinheiro(l.investimento) },
  { titulo: "Impressões", valor: (l) => num(l.impressoes) },
  { titulo: "Alcance", valor: (l) => num(l.alcance) },
  { titulo: "Cliques no link", valor: (l) => num(l.cliques) },
  { titulo: "Visitas ao funil", valor: (l) => num(l.visitas) },
  { titulo: "Cadastros iniciados", valor: (l) => num(l.cadastrosIniciados) },
  { titulo: "Cadastros concluídos", valor: (l) => num(l.cadastrosConcluidos) },
  { titulo: "Conversas (WhatsApp)", valor: (l) => num(l.conversas) },
  { titulo: "Negociações", valor: (l) => num(l.negociacoes) },
  { titulo: "Vendas", valor: (l) => num(l.vendas) },
  { titulo: "Faturamento", valor: (l) => dinheiro(l.faturamento) },
  { titulo: "Custo por interessado", valor: (l) => dinheiro(l.custoPorInteressado) },
  { titulo: "Custo por venda", valor: (l) => dinheiro(l.custoPorVenda) },
  { titulo: "Conversão (venda/cadastro)", valor: (l) => pct(l.taxaConversao) },
];

export default async function NeotecEmpresasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const de = dataValida(sp.de) ?? hojeSP(-29);
  const ate = dataValida(sp.ate) ?? hojeSP();
  const instituicao = sp.inst && INSTITUICOES_NEOTEC_EMPRESAS.some((i) => i.slug === sp.inst) ? sp.inst : null;

  let painel: Awaited<ReturnType<typeof obterPainelNeotecEmpresas>> | null = null;
  let erro: string | null = null;
  try {
    painel = await obterPainelNeotecEmpresas({ de, ate, instituicao });
  } catch (e) {
    erro = e instanceof Error ? e.message : "Erro ao carregar o painel";
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-foreground">NEOTEC EMPRESAS</h1>
          <p className="text-sm text-muted-foreground">9 anúncios, um por instituição de Araguari → funil Quero meu iPhone → CRM → venda. A instituição é a origem do anúncio, não comprovação de vínculo.</p>
        </div>
        <Link href="/neo-performance" className="text-sm text-primary hover:underline">← Voltar ao Performance</Link>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">De<input type="date" name="de" defaultValue={de} className="h-9 rounded-md border border-border bg-background px-2" /></label>
        <label className="flex flex-col gap-1">Até<input type="date" name="ate" defaultValue={ate} className="h-9 rounded-md border border-border bg-background px-2" /></label>
        <label className="flex flex-col gap-1">Instituição
          <select name="inst" defaultValue={instituicao ?? ""} className="h-9 rounded-md border border-border bg-background px-2">
            <option value="">Todas</option>
            {INSTITUICOES_NEOTEC_EMPRESAS.map((i) => <option key={i.slug} value={i.slug}>{String(i.ordem).padStart(2, "0")} · {i.nome}</option>)}
          </select>
        </label>
        <button type="submit" className="h-9 rounded-md bg-primary px-4 font-medium text-primary-foreground">Filtrar</button>
      </form>

      {erro && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      {painel && (
        <>
          {!painel.meta.configurado && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">Investimento, impressões, alcance e cliques aparecem quando o Meta Ads estiver conectado ({painel.meta.motivo}). Os números do site e do CRM abaixo já são reais.</p>
          )}
          {painel.meta.erro && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">O Meta não respondeu: {painel.meta.erro}</p>}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Investimento total", dinheiro(painel.total.investimento)],
              ["Cadastros concluídos", num(painel.total.cadastrosConcluidos)],
              ["Vendas", num(painel.total.vendas)],
              ["Faturamento", dinheiro(painel.total.faturamento)],
              ["Custo por interessado", dinheiro(painel.total.custoPorInteressado)],
              ["Custo por venda", dinheiro(painel.total.custoPorVenda)],
              ["Alcance da campanha", num(painel.meta.alcanceCampanha)],
              ["Conversão", pct(painel.total.taxaConversao)],
            ].map(([t, v]) => (
              <Card key={t}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-lg font-semibold">{v}</p></CardContent></Card>
            ))}
          </div>

          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr><th className="p-2">Instituição</th>{COLUNAS.map((c) => <th key={c.titulo} className="p-2 text-right">{c.titulo}</th>)}</tr>
                </thead>
                <tbody>
                  {painel.linhas.map((l) => (
                    <tr key={l.slug} className="border-t border-border">
                      <td className="p-2 font-medium"><Link href={`?de=${de}&ate=${ate}&inst=${l.slug}`} className="hover:underline">{String(l.ordem).padStart(2, "0")} · {l.nome}</Link></td>
                      {COLUNAS.map((c) => <td key={c.titulo} className="p-2 text-right tabular-nums">{c.valor(l)}</td>)}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-border bg-muted/30 font-semibold">
                    <td className="p-2">Total</td>
                    {COLUNAS.map((c) => <td key={c.titulo} className="p-2 text-right tabular-nums">{c.valor(painel!.total)}</td>)}
                  </tr>
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="overflow-x-auto p-0">
              <p className="p-3 text-sm font-medium">Leads da campanha ({painel.leads.length})</p>
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr><th className="p-2">Entrada</th><th className="p-2">Nome</th><th className="p-2">Telefone</th><th className="p-2">Instituição (anúncio)</th><th className="p-2">Disse que</th><th className="p-2">Produto</th><th className="p-2">Status</th><th className="p-2">Responsável</th></tr>
                </thead>
                <tbody>
                  {painel.leads.length === 0 && <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">Nenhum lead da campanha neste período.</td></tr>}
                  {painel.leads.map((l) => (
                    <tr key={l.id} className="border-t border-border">
                      <td className="p-2">{new Date(l.criadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td>
                      <td className="p-2">{l.nome}</td>
                      <td className="p-2"><a href={`https://wa.me/55${l.telefone}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{l.telefone}</a></td>
                      <td className="p-2">{l.instituicao}</td>
                      <td className="p-2">{l.vinculo ? VINCULO[l.vinculo] ?? l.vinculo : "—"}</td>
                      <td className="p-2">{l.produto ?? "—"}</td>
                      <td className="p-2">{STATUS[l.status] ?? l.status}</td>
                      <td className="p-2">{l.responsavel ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
