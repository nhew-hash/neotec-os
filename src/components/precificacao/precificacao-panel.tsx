"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { atualizarConfigPrecificacaoAction, atualizarTaxaParcelamentoAction, adicionarTaxaParcelamentoAction, alternarTaxaParcelamentoAction } from "@/services/precificacao/precificacao.actions";
import { PricingEngine } from "@/services/precificacao/pricing-engine";
import { formatCurrency } from "@/utils";
import type { ConfiguracaoPrecificacao, TaxaParcelamentoDb } from "@/types";

export function PrecificacaoPanel({ config: configInicial, taxas: taxasIniciais }: { config: ConfiguracaoPrecificacao; taxas: TaxaParcelamentoDb[] }) {
  const router = useRouter();
  const [modoJuros, setModoJuros] = useState(configInicial.modo_juros);
  const [descontoPix, setDescontoPix] = useState(configInicial.desconto_pix_percentual);
  const [semJurosAte, setSemJurosAte] = useState(configInicial.parcelas_sem_juros_ate ?? 12);
  const [cashbackPercentual, setCashbackPercentual] = useState(configInicial.cashback_percentual_padrao);
  const [whatsappStaff, setWhatsappStaff] = useState(configInicial.whatsapp_notificacao_staff ?? "");
  const [taxas, setTaxas] = useState(taxasIniciais);
  const [simuladorPreco, setSimuladorPreco] = useState(7400);
  const [simuladorCusto, setSimuladorCusto] = useState(5000);
  const [novaParcela, setNovaParcela] = useState("");
  const [novaTaxa, setNovaTaxa] = useState("");
  const [erroTaxa, setErroTaxa] = useState<string | null>(null);

  async function adicionarParcela() {
    setErroTaxa(null);
    const n = Number(novaParcela);
    const t = Number(novaTaxa.replace(",", "."));
    if (!Number.isInteger(n) || n < 1 || n > 18) return setErroTaxa("Escolha uma parcela de 1x a 18x");
    if (taxas.some((x) => x.parcela === n)) return setErroTaxa(`${n}x já está na tabela — edite a taxa na linha dela`);
    if (!novaTaxa.trim() || !(t >= 0 && t < 100)) return setErroTaxa("Informe a taxa em %");
    const r = await adicionarTaxaParcelamentoAction(n, t);
    if (!r.success) return setErroTaxa(r.error);
    setNovaParcela(""); setNovaTaxa("");
    router.refresh();
  }

  function alternarParcela(id: string, ativo: boolean) {
    setTaxas((prev) => prev.map((t) => (t.id === id ? { ...t, ativo } : t)));
    alternarTaxaParcelamentoAction(id, ativo).then(() => router.refresh());
  }

  function salvarConfig(input: Partial<Pick<ConfiguracaoPrecificacao, "modo_juros" | "desconto_pix_percentual" | "parcelas_sem_juros_ate" | "cashback_percentual_padrao" | "whatsapp_notificacao_staff">>) {
    atualizarConfigPrecificacaoAction(input).then(() => router.refresh());
  }

  function salvarTaxa(id: string, valor: number) {
    setTaxas((prev) => prev.map((t) => (t.id === id ? { ...t, taxa_percentual: valor } : t)));
    atualizarTaxaParcelamentoAction(id, valor).then(() => router.refresh());
  }

  // Simulador — usa o MESMO PricingEngine que a loja usa de verdade,
  // com as taxas do estado local (reflete edição em tempo real, antes
  // até de salvar) — "alterando qualquer taxa, tudo recalcula sozinho".
  const resultado = useMemo(() => {
    const engine = new PricingEngine(
      taxas.filter((t) => t.ativo).map((t) => ({ parcela: t.parcela, taxaPercentual: t.taxa_percentual })),
      { modoJuros, descontoPixPercentual: descontoPix, parcelasSemJurosAte: semJurosAte }
    );
    return engine.calcular(simuladorPreco, simuladorCusto || null);
  }, [taxas, modoJuros, descontoPix, semJurosAte, simuladorPreco, simuladorCusto]);

  const taxaPix = taxas.find((t) => t.parcela === 0);
  const taxasParcelas = taxas.filter((t) => t.parcela >= 1).sort((a, b) => a.parcela - b.parcela);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader><CardTitle>Modo de juros</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={modoJuros === "repassar_juros"} onChange={() => { setModoJuros("repassar_juros"); salvarConfig({ modo_juros: "repassar_juros" }); }} className="accent-primary" />
              Repassar juros ao cliente
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={modoJuros === "embutir_juros"} onChange={() => { setModoJuros("embutir_juros"); salvarConfig({ modo_juros: "embutir_juros" }); }} className="accent-primary" />
              Embutir juros no preço (oferece parcelamento "sem juros" pro cliente)
            </label>
            {modoJuros === "embutir_juros" && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Sem juros até</span>
                <Input type="number" min={1} max={18} step={1} value={semJurosAte} onChange={(e) => setSemJurosAte(Number(e.target.value) || 1)} onBlur={(e) => salvarConfig({ parcelas_sem_juros_ate: Math.min(18, Math.max(1, Math.round(Number(e.target.value) || 12))) })} className="w-20" />
                <span className="text-muted-foreground">x — acima disso o cliente paga com juros</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Desconto Pix</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Input type="number" step="0.01" value={descontoPix} onChange={(e) => setDescontoPix(Number(e.target.value) || 0)} onBlur={(e) => salvarConfig({ desconto_pix_percentual: Number(e.target.value) || 0 })} className="w-24" />
              <span className="text-sm text-muted-foreground">% de desconto pra quem paga no Pix</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Cashback</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Input type="number" step="0.1" value={cashbackPercentual} onChange={(e) => setCashbackPercentual(Number(e.target.value) || 0)} onBlur={(e) => salvarConfig({ cashback_percentual_padrao: Number(e.target.value) || 0 })} className="w-24" />
              <span className="text-sm text-muted-foreground">% que o cliente recebe de volta em saldo, em toda compra (padrão — dá pra sobrescrever por produto)</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Notificação de pedido e trade-in</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Input
                type="tel" placeholder="41999999999" value={whatsappStaff}
                onChange={(e) => setWhatsappStaff(e.target.value)}
                onBlur={(e) => salvarConfig({ whatsapp_notificacao_staff: e.target.value.trim() || null })}
                className="w-48"
              />
              <span className="text-sm text-muted-foreground">Número (com DDD, sem +55) que recebe aviso automático no WhatsApp toda vez que entrar pedido novo ou solicitação de trade-in. Deixa vazio pra desligar.</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Tabela de taxas</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="mb-1 text-xs text-muted-foreground">100% editável — nunca fixa em código. Troque de gateway (Mercado Pago, InfinitePay, Stone, PagBank) só reeditando aqui.</p>
            {taxaPix && (
              <div className="flex items-center justify-between rounded-md bg-secondary px-3 py-2">
                <span className="text-sm font-medium text-foreground">Pix</span>
                <div className="flex items-center gap-1">
                  <Input type="number" step="0.01" defaultValue={taxaPix.taxa_percentual} onBlur={(e) => salvarTaxa(taxaPix.id, Number(e.target.value) || 0)} className="h-7 w-20 text-xs" />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
            )}
            {taxasParcelas.map((t) => (
              <div key={t.id} className="flex items-center justify-between border-b border-border py-1.5 last:border-0">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={t.ativo} onChange={(e) => alternarParcela(t.id, e.target.checked)} className="accent-primary" title="Oferecer essa parcela" />
                  <span className={t.ativo ? "" : "text-muted-foreground line-through"}>{t.parcela}x</span>
                </label>
                <div className="flex items-center gap-1">
                  <Input type="number" step="0.01" defaultValue={t.taxa_percentual} onBlur={(e) => salvarTaxa(t.id, Number(e.target.value) || 0)} className="h-7 w-20 text-xs" />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
            ))}
            <div className="mt-2 flex flex-col gap-2 rounded-md border border-dashed border-border p-2.5">
              <p className="text-xs text-muted-foreground">A maquininha parcela em até <strong>18x</strong>. Adicione as parcelas que faltam com a taxa que aparece no app da maquininha:</p>
              <div className="flex items-center gap-2">
                <select value={novaParcela} onChange={(e) => setNovaParcela(e.target.value)} className="h-8 rounded-md border border-border bg-background px-2 text-sm">
                  <option value="">Parcela</option>
                  {Array.from({ length: 18 }, (_, i) => i + 1).filter((n) => !taxas.some((x) => x.parcela === n)).map((n) => <option key={n} value={n}>{n}x</option>)}
                </select>
                <Input type="number" step="0.01" placeholder="Taxa %" value={novaTaxa} onChange={(e) => setNovaTaxa(e.target.value)} className="h-8 w-24 text-xs" />
                <button type="button" onClick={adicionarParcela} className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">Adicionar</button>
              </div>
              {erroTaxa && <p className="text-xs text-danger">{erroTaxa}</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader><CardTitle>Simulador</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2">
              <div className="flex flex-1 flex-col gap-1">
                <label className="text-xs text-muted-foreground">Preço líquido desejado</label>
                <Input type="number" value={simuladorPreco} onChange={(e) => setSimuladorPreco(Number(e.target.value) || 0)} />
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <label className="text-xs text-muted-foreground">Custo (opcional, pra ver lucro)</label>
                <Input type="number" value={simuladorCusto} onChange={(e) => setSimuladorCusto(Number(e.target.value) || 0)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2 p-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Preço de vitrine</span><span className="neotec-dado font-semibold text-foreground">{formatCurrency(resultado.precoVitrine)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Preço Pix</span><span className="neotec-dado font-semibold text-success">{formatCurrency(resultado.precoPix)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Recebimento líquido (Pix)</span><span className="neotec-dado">{formatCurrency(resultado.recebimentoLiquidoPix)}</span></div>
            {resultado.lucroLiquidoVitrine != null && (
              <div className="flex justify-between border-t border-border pt-2"><span className="text-muted-foreground">Lucro líquido</span><span className="neotec-dado font-semibold text-success">{formatCurrency(resultado.lucroLiquidoVitrine)}</span></div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Parcelas</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-1">
            {resultado.parcelas.map((p) => (
              <div key={p.numero} className="flex items-center justify-between text-xs">
                <span className="text-foreground">{p.numero}x de {formatCurrency(p.valorParcela)}</span>
                <span className={p.temJuros ? "text-warning" : "text-success"}>{p.temJuros ? "com juros" : "sem juros"} — recebe {formatCurrency(p.recebimentoLiquido)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
