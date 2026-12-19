"use client";

import { useMemo, useState } from "react";
import { Check, Clock, PackageCheck, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils";
import {
  agruparEscada, montarEscada, ROTULO_FAIXA,
  type AparelhoCatalogo, type CondicaoComercial, type OpcaoEscada,
} from "@/services/crediario-inteligente/regras";

const DISP: Record<AparelhoCatalogo["disponibilidade"], { rotulo: string; classe: string }> = {
  em_estoque: { rotulo: "Em estoque", classe: "bg-success-soft text-success-text" },
  sob_encomenda: { rotulo: "Sob encomenda", classe: "bg-primary/10 text-primary" },
  a_confirmar: { rotulo: "Disponibilidade a confirmar", classe: "bg-warning-soft text-warning-text" },
  indisponivel: { rotulo: "Indisponível", classe: "bg-secondary text-muted-foreground" },
};

function nomeAparelho(a: AparelhoCatalogo) {
  return [a.modelo, a.armazenamento, a.cor].filter(Boolean).join(" ");
}

/**
 * Escada de upgrade: o que cabe no orçamento e quanto falta para os modelos
 * melhores. Os valores são os da tabela comercial (nunca recalculados).
 * Parcela acima do que o cliente consegue pagar fica separada e marcada.
 */
export function EscadaUpgrade({ aparelhos, condicoes, entradaTotal, capacidadeMensal, onEscolher, escolhendo }: {
  aparelhos: AparelhoCatalogo[];
  condicoes: CondicaoComercial[];
  entradaTotal: number;
  capacidadeMensal: number;
  onEscolher: (aparelhoId: string, modalidade: "neoloc" | "parcelex") => void;
  escolhendo: boolean;
}) {
  const escada = useMemo(() => montarEscada(aparelhos, condicoes, { entradaTotal, capacidadeMensal }), [aparelhos, condicoes, entradaTotal, capacidadeMensal]);
  const grupos = useMemo(() => agruparEscada(escada), [escada]);
  const [comparar, setComparar] = useState<string[]>([]);
  const [parcelexId, setParcelexId] = useState("");
  const selecionados = escada.filter((o) => comparar.includes(o.aparelho.id));

  function alternar(id: string) {
    setComparar((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3)));
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm">
        Orçamento: <strong>{formatCurrency(entradaTotal)}</strong> de entrada e até <strong>{formatCurrency(capacidadeMensal)}</strong> por mês.
      </p>

      {grupos.length === 0 && (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhum aparelho com condição NeoLoc cadastrada e disponível. Cadastre em “Aparelhos e condições” ou use a Parcelex abaixo.
        </p>
      )}

      {grupos.map((g) => (
        <section key={g.faixa} aria-label={g.faixa === "parcela_acima" ? "Parcela acima da capacidade" : ROTULO_FAIXA[g.faixa]}>
          <h3 className={cn("mb-2 text-sm font-semibold", g.faixa === "cabe" ? "text-success-text" : g.faixa === "parcela_acima" ? "text-danger" : "text-foreground")}>
            {g.faixa === "parcela_acima" ? `Parcela acima de ${formatCurrency(capacidadeMensal)}/mês (o cliente disse que não consegue)` : ROTULO_FAIXA[g.faixa]}
          </h3>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {g.opcoes.map((o) => <CartaoOpcao key={o.aparelho.id} opcao={o} comparando={comparar.includes(o.aparelho.id)} onComparar={() => alternar(o.aparelho.id)} onEscolher={() => onEscolher(o.aparelho.id, "neoloc")} escolhendo={escolhendo} />)}
          </ul>
        </section>
      ))}

      {selecionados.length >= 2 && (
        <section aria-label="Comparação" className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead><tr className="bg-secondary/60 text-left text-xs text-muted-foreground"><th className="p-2.5">Comparar</th>{selecionados.map((o) => <th key={o.aparelho.id} className="p-2.5 font-semibold text-foreground">{nomeAparelho(o.aparelho)}</th>)}</tr></thead>
            <tbody>
              <Linha rotulo="Entrada" valores={selecionados.map((o) => formatCurrency(o.condicao.entrada))} />
              <Linha rotulo="Parcelas" valores={selecionados.map((o) => `${o.condicao.parcelas}x ${formatCurrency(o.condicao.valorParcela)}`)} />
              <Linha rotulo="Falta de entrada" valores={selecionados.map((o) => (o.faltaEntrada > 0 ? formatCurrency(o.faltaEntrada) : "—"))} />
              <Linha rotulo="Cabe na parcela?" valores={selecionados.map((o) => (o.parcelaCabe ? "Sim" : `Não (+${formatCurrency(o.excessoParcela)})`))} />
              <Linha rotulo="Disponibilidade" valores={selecionados.map((o) => DISP[o.aparelho.disponibilidade].rotulo)} />
              <Linha rotulo="Condição" valores={selecionados.map((o) => o.aparelho.condicao ?? (o.aparelho.tipo === "lacrado" ? "Lacrado" : "Original"))} />
            </tbody>
          </table>
        </section>
      )}

      <section className="rounded-xl border border-border p-3">
        <h3 className="mb-1 text-sm font-semibold">Parcelex</h3>
        <p className="mb-2 text-xs text-muted-foreground">Os valores da Parcelex vêm da plataforma (limite, entrada e parcelas) depois da análise. Escolha o aparelho para enviar a proposta.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select value={parcelexId} onChange={(e) => setParcelexId(e.target.value)} className="h-10 flex-1 rounded-md border border-input bg-background px-2 text-sm" aria-label="Aparelho para Parcelex">
            <option value="">Escolha o aparelho…</option>
            {aparelhos.filter((a) => a.ativo && a.disponibilidade !== "indisponivel").map((a) => <option key={a.id} value={a.id}>{nomeAparelho(a)}{a.condicao ? ` — ${a.condicao}` : ""} · {DISP[a.disponibilidade].rotulo}</option>)}
          </select>
          <Button type="button" variant="outline" disabled={!parcelexId || escolhendo} onClick={() => onEscolher(parcelexId, "parcelex")}>Escolher com Parcelex</Button>
        </div>
      </section>
    </div>
  );
}

function Linha({ rotulo, valores }: { rotulo: string; valores: string[] }) {
  return <tr className="border-t border-border"><td className="p-2.5 text-xs text-muted-foreground">{rotulo}</td>{valores.map((v, i) => <td key={i} className="p-2.5 tabular-nums">{v}</td>)}</tr>;
}

function CartaoOpcao({ opcao: o, comparando, onComparar, onEscolher, escolhendo }: { opcao: OpcaoEscada; comparando: boolean; onComparar: () => void; onEscolher: () => void; escolhendo: boolean }) {
  const d = DISP[o.aparelho.disponibilidade];
  return (
    <li className={cn("flex flex-col gap-2 rounded-xl border bg-card p-3", o.faixa === "cabe" && o.parcelaCabe ? "border-success/40" : "border-border")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium leading-snug">{nomeAparelho(o.aparelho)}</p>
          {o.aparelho.condicao && <p className="text-xs font-medium text-warning-text">{o.aparelho.condicao}</p>}
          <p className="text-[11px] text-muted-foreground">{o.aparelho.tipo === "lacrado" ? "Lacrado" : o.aparelho.tipo === "seminovo" ? "Seminovo" : "Condição especial"}</p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", d.classe)}>{d.rotulo}</span>
      </div>
      <p className="text-sm tabular-nums">Entrada <strong>{formatCurrency(o.condicao.entrada)}</strong> + {o.condicao.parcelas}x <strong>{formatCurrency(o.condicao.valorParcela)}</strong></p>
      {o.faltaEntrada > 0 ? (
        <p className="text-sm font-semibold text-primary">Faltam {formatCurrency(o.faltaEntrada)} de entrada</p>
      ) : (
        <p className="flex items-center gap-1 text-sm font-semibold text-success-text"><Check className="h-4 w-4" aria-hidden />A entrada cobre{o.sobraEntrada > 0 ? ` (sobram ${formatCurrency(o.sobraEntrada)})` : ""}</p>
      )}
      {!o.parcelaCabe && <p className="text-xs font-medium text-danger">Parcela {formatCurrency(o.excessoParcela)} acima do que o cliente disse que paga.</p>}
      {o.aparelho.disponibilidade !== "em_estoque" && (
        <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="h-3 w-3" aria-hidden />{o.aparelho.disponibilidade === "sob_encomenda" ? `Sob encomenda${o.aparelho.prazoReposicaoDias != null ? ` (~${o.aparelho.prazoReposicaoDias} dia(s) úteis, se o fornecedor confirmar)` : ""}` : "Confirmar com o fornecedor antes de prometer prazo"}</p>
      )}
      <div className="mt-auto flex gap-2 pt-1">
        <Button type="button" size="sm" className="flex-1" onClick={onEscolher} disabled={escolhendo}><PackageCheck className="h-4 w-4" />Escolher (NeoLoc)</Button>
        <Button type="button" size="sm" variant={comparando ? "default" : "outline"} onClick={onComparar} aria-pressed={comparando} title="Comparar"><Scale className="h-4 w-4" /><span className="sr-only">Comparar</span></Button>
      </div>
    </li>
  );
}
