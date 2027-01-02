import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, Smartphone } from "lucide-react";
import { formatCurrency, formatDate } from "@/utils";
import type { Extrato, PrevisaoMes } from "@/utils/investidor-extrato";
import { LUCRO_ESTIMADO_POR_TELEFONE } from "@/utils/investidor-extrato";
import type { InvestidorVenda } from "@/types";

/**
 * Extrato e vendas do investidor (Fase 287). Componentes só de exibição,
 * sem "use client", usados no painel da equipe e no painel do investidor.
 */

export function ResumoExtratoCards({ extrato, lucroVendas }: { extrato: Extrato; lucroVendas: number }) {
  const itens = [
    { label: "Investido em telefones hoje", valor: extrato.capitalAtual, cor: "text-foreground" },
    { label: "Entrou (aportes)", valor: extrato.totalEntradas, cor: "text-success" },
    { label: "Saiu (retornos e devoluções)", valor: extrato.totalSaidas, cor: "text-danger" },
    { label: "Lucro das vendas", valor: lucroVendas, cor: "text-success" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {itens.map((i) => (
        <div key={i.label} className="flex flex-col gap-1 rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
          <span className="text-xs font-medium text-muted-foreground">{i.label}</span>
          <span className={`font-display text-xl font-bold ${i.cor}`}>{formatCurrency(i.valor)}</span>
        </div>
      ))}
    </div>
  );
}

export function ExtratoInvestidor({ extrato }: { extrato: Extrato }) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Entradas e saídas</h2>
        <span className="text-xs text-muted-foreground">
          Retornos pagos {formatCurrency(extrato.totalRetornos)}
          {extrato.totalReinvestido > 0 && ` · Lucro reinvestido ${formatCurrency(extrato.totalReinvestido)}`}
        </span>
      </div>
      {extrato.linhas.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">Nenhuma movimentação ainda.</p>
      ) : (
        <div className="flex flex-col">
          {extrato.linhas.map((l) => (
            <div key={l.id} className="flex items-center gap-3 border-b border-black/[0.04] py-2.5 text-sm last:border-0">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${l.entrada ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                {l.entrada ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-foreground">{l.rotulo}{l.observacao && <span className="text-muted-foreground"> · {l.observacao}</span>}</p>
                <p className="text-xs text-muted-foreground">{formatDate(l.data)} · capital {formatCurrency(l.saldoCapital)}</p>
              </div>
              <span className={`shrink-0 font-medium ${l.entrada ? "text-success" : "text-danger"}`}>
                {l.entrada ? "+" : "−"}{formatCurrency(l.valor)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VendasInvestidor({ vendas, acao }: { vendas: InvestidorVenda[]; acao?: (venda: InvestidorVenda) => ReactNode }) {
  const temSimulada = vendas.some((v) => v.simulada);
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-foreground">Vendas com seu dinheiro</h2>
      {vendas.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">Nenhuma venda registrada ainda.</p>
      ) : (
        <div className="flex flex-col">
          {vendas.map((v) => (
            <div key={v.id} className="flex items-center gap-3 border-b border-black/[0.04] py-2.5 text-sm last:border-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-foreground">
                  {v.aparelho}
                  {v.simulada && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">estimada</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(v.data)}
                  {v.valor_compra != null && ` · comprado ${formatCurrency(v.valor_compra)}`}
                  {v.valor_venda != null && ` · vendido ${formatCurrency(v.valor_venda)}`}
                  {v.observacao && ` · ${v.observacao}`}
                </p>
              </div>
              <span className="shrink-0 font-medium text-success">+{formatCurrency(v.lucro_investidor)}</span>
              {acao?.(v)}
            </div>
          ))}
        </div>
      )}
      {temSimulada && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          &quot;Estimada&quot; quer dizer que o aparelho exato dessa venda não foi anotado na época. O lucro é o que foi pago; o aparelho é aproximado.
        </p>
      )}
    </div>
  );
}

export function RetornosPorMes({ extrato }: { extrato: Extrato }) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Quanto você recebeu por mês</h2>
        <span className="text-xs text-muted-foreground">Total {formatCurrency(extrato.totalRetornos)}</span>
      </div>
      {extrato.retornosPorMes.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">Nenhum retorno pago ainda.</p>
      ) : (
        <div className="flex flex-col">
          {extrato.retornosPorMes.map((m) => (
            <div key={m.mes} className="flex items-center justify-between border-b border-black/[0.04] py-2 text-sm last:border-0">
              <span className="text-foreground">{m.rotulo}<span className="text-xs text-muted-foreground"> · {m.quantidade} Pix</span></span>
              <span className="font-medium text-success">{formatCurrency(m.total)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TelefonesInvestidor({ telefones, capitalAtual, acao }: { telefones: InvestidorVenda[]; capitalAtual: number; acao?: (t: InvestidorVenda) => ReactNode }) {
  const total = telefones.reduce((t, v) => t + Number(v.valor_compra ?? 0), 0);
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Seu dinheiro em telefones agora</h2>
        <span className="text-sm font-semibold text-foreground">{formatCurrency(total || capitalAtual)}</span>
      </div>
      {telefones.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">{formatCurrency(capitalAtual)} aplicados em telefones na loja.</p>
      ) : (
        <div className="flex flex-col">
          {telefones.map((t) => (
            <div key={t.id} className="flex items-center gap-3 border-b border-black/[0.04] py-2.5 text-sm last:border-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-foreground">{t.aparelho}</p>
                <p className="text-xs text-muted-foreground">na loja, esperando venda</p>
              </div>
              <span className="shrink-0 font-medium text-foreground">{formatCurrency(Number(t.valor_compra ?? 0))}</span>
              {acao?.(t)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PrevisaoDoMes({ previsao }: { previsao: PrevisaoMes }) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Previsão de {previsao.rotuloMes}</h2>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">estimativa</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Já recebeu no mês</span>
          <span className="font-display text-lg font-bold text-success">{formatCurrency(previsao.recebidoNoMes)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Ainda pode receber</span>
          <span className="font-display text-lg font-bold text-foreground">até {formatCurrency(previsao.potencialRestante)}</span>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Cada telefone seu vendido rende uns {formatCurrency(LUCRO_ESTIMADO_POR_TELEFONE)} pra você. Você tem {previsao.telefones} na loja agora; o valor depende de quantos venderem no mês, então é previsão, não garantia.
      </p>
    </div>
  );
}
