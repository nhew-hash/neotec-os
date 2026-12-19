"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency, formatDate } from "@/utils";
import { salvarAparelhoAction, salvarCondicaoAction } from "@/services/crediario-inteligente/ci.actions";

export type AparelhoLinha = {
  id: string; tipo: "lacrado" | "seminovo" | "especial"; modelo: string; armazenamento: string | null; cor: string | null; condicao: string | null;
  bateria: number | null; disponibilidade: "em_estoque" | "sob_encomenda" | "a_confirmar" | "indisponivel"; prazoReposicaoDias: number | null;
  garantia: string | null; precoVenda: number | null; observacoes: string | null; ativo: boolean;
  custo: { min: number | null; max: number | null; fornecedor: string | null; dataCotacao: string | null } | null;
};
export type CondicaoLinha = { id: string; modelo: string; modalidade: "neoloc" | "parcelex"; entrada: number; parcelas: number; valorParcela: number; ativo: boolean };

const DISP = { em_estoque: "Em estoque", sob_encomenda: "Sob encomenda", a_confirmar: "A confirmar", indisponivel: "Indisponível" } as const;
const TIPO = { lacrado: "Lacrados Apple", seminovo: "Seminovos", especial: "Condições especiais" } as const;

function faixa(c: AparelhoLinha["custo"]) {
  if (!c || c.min == null) return "Sem cotação";
  return c.max != null && c.max !== c.min ? `${formatCurrency(c.min)} a ${formatCurrency(c.max)}` : formatCurrency(c.min);
}

export function AparelhosEditor({ aparelhos, condicoes, ehGestao, ehAdmin }: { aparelhos: AparelhoLinha[]; condicoes: CondicaoLinha[]; ehGestao: boolean; ehAdmin: boolean }) {
  const [editando, setEditando] = useState<AparelhoLinha | "novo" | null>(null);
  const [cond, setCond] = useState<CondicaoLinha | "nova" | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Tabela comercial NeoLoc</h2>
            <p className="text-xs text-muted-foreground">Definida pelo dono. Não é recalculada pelo custo. Toda alteração fica no histórico; cada atendimento guarda a cópia da condição de quando foi escolhida.</p>
          </div>
          {ehAdmin && <Button size="sm" variant="outline" onClick={() => setCond("nova")}><Plus className="h-4 w-4" />Nova condição</Button>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Modelo</th><th className="p-2">Entrada</th><th className="p-2">Parcelamento</th><th className="p-2">Total</th><th className="p-2" /></tr></thead>
            <tbody>
              {condicoes.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="p-2 font-medium">{c.modelo}{c.modalidade === "parcelex" && <span className="ml-1 text-xs text-muted-foreground">(Parcelex)</span>}</td>
                  <td className="p-2 tabular-nums">{formatCurrency(c.entrada)}</td>
                  <td className="p-2 tabular-nums">{c.parcelas}x {formatCurrency(c.valorParcela)}</td>
                  <td className="p-2 tabular-nums text-muted-foreground">{formatCurrency(c.entrada + c.parcelas * c.valorParcela)}</td>
                  <td className="p-2 text-right">{ehAdmin && <Button size="sm" variant="ghost" onClick={() => setCond(c)} aria-label={`Editar ${c.modelo}`}><Pencil className="h-4 w-4" /></Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {(["lacrado", "seminovo", "especial"] as const).map((t) => {
        const lista = aparelhos.filter((a) => a.tipo === t);
        return (
          <section key={t} className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">{TIPO[t]} ({lista.length})</h2>
              {t === "lacrado" && ehGestao && <Button size="sm" variant="outline" onClick={() => setEditando("novo")}><Plus className="h-4 w-4" />Novo aparelho</Button>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Aparelho</th><th className="p-2">Disponibilidade</th><th className="p-2">Garantia</th>{ehGestao && <th className="p-2">Custo (referência)</th>}<th className="p-2" /></tr></thead>
                <tbody>
                  {lista.map((a) => (
                    <tr key={a.id} className={`border-t border-border ${a.ativo ? "" : "opacity-50"}`}>
                      <td className="p-2"><span className="font-medium">{[a.modelo, a.armazenamento, a.cor].filter(Boolean).join(" ")}</span>{a.condicao && <span className="block text-xs font-medium text-warning-text">{a.condicao}</span>}{a.bateria != null && <span className="block text-xs text-muted-foreground">Bateria {a.bateria}%</span>}</td>
                      <td className="p-2">{DISP[a.disponibilidade]}{a.prazoReposicaoDias != null && <span className="block text-xs text-muted-foreground">~{a.prazoReposicaoDias} dia(s)</span>}</td>
                      <td className="p-2 text-muted-foreground">{a.garantia ?? "—"}</td>
                      {ehGestao && <td className="p-2 tabular-nums">{faixa(a.custo)}{a.custo?.dataCotacao && <span className="block text-xs text-muted-foreground">cotado em {formatDate(a.custo.dataCotacao)}{a.custo.fornecedor ? ` · ${a.custo.fornecedor}` : ""}</span>}</td>}
                      <td className="p-2 text-right">{ehGestao && <Button size="sm" variant="ghost" onClick={() => setEditando(a)} aria-label={`Editar ${a.modelo}`}><Pencil className="h-4 w-4" /></Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <Sheet open={editando !== null} onOpenChange={(v) => !v && setEditando(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto p-4 sm:max-w-md">
          <SheetTitle className="text-lg font-semibold">{editando === "novo" ? "Novo aparelho" : "Editar aparelho"}</SheetTitle>
          {editando && <FormAparelho inicial={editando === "novo" ? null : editando} aoSalvar={() => setEditando(null)} />}
        </SheetContent>
      </Sheet>
      <Sheet open={cond !== null} onOpenChange={(v) => !v && setCond(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto p-4 sm:max-w-md">
          <SheetTitle className="text-lg font-semibold">{cond === "nova" ? "Nova condição" : "Editar condição"}</SheetTitle>
          {cond && <FormCondicao inicial={cond === "nova" ? null : cond} aoSalvar={() => setCond(null)} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">{rotulo}</span>{children}</label>;
}

function FormAparelho({ inicial, aoSalvar }: { inicial: AparelhoLinha | null; aoSalvar: () => void }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const [f, setF] = useState({
    tipo: inicial?.tipo ?? "lacrado", modelo: inicial?.modelo ?? "", armazenamento: inicial?.armazenamento ?? "", cor: inicial?.cor ?? "", condicao: inicial?.condicao ?? "",
    bateria: inicial?.bateria != null ? String(inicial.bateria) : "", disponibilidade: inicial?.disponibilidade ?? "a_confirmar", prazo: inicial?.prazoReposicaoDias != null ? String(inicial.prazoReposicaoDias) : "",
    garantia: inicial?.garantia ?? "", precoVenda: inicial?.precoVenda ? String(inicial.precoVenda) : "", observacoes: inicial?.observacoes ?? "", ativo: inicial?.ativo ?? true,
    custoMin: inicial?.custo?.min != null ? String(inicial.custo.min) : "", custoMax: inicial?.custo?.max != null ? String(inicial.custo.max) : "", fornecedor: inicial?.custo?.fornecedor ?? "", dataCotacao: inicial?.custo?.dataCotacao ?? "",
  });
  const n = (v: string) => (v ? Number(v.replace(",", ".")) : null);
  function salvar() {
    setErro(null);
    start(async () => {
      const r = await salvarAparelhoAction({
        id: inicial?.id, tipo: f.tipo, modelo: f.modelo, armazenamento: f.armazenamento, cor: f.cor, condicao: f.condicao, bateria: n(f.bateria), disponibilidade: f.disponibilidade,
        prazoReposicaoDias: n(f.prazo), garantia: f.garantia, precoVenda: n(f.precoVenda), observacoes: f.observacoes, ativo: f.ativo,
        custoMin: n(f.custoMin), custoMax: n(f.custoMax), fornecedor: f.fornecedor, dataCotacao: f.dataCotacao,
      });
      if (!r.success) return setErro(r.error);
      aoSalvar();
      router.refresh();
    });
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      <Campo rotulo="Tipo"><select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as typeof f.tipo })} className="h-10 rounded-md border border-input bg-background px-2 text-sm"><option value="lacrado">Lacrado Apple</option><option value="seminovo">Seminovo</option><option value="especial">Condição especial</option></select></Campo>
      <Campo rotulo="Modelo (igual ao da tabela comercial, ex.: iPhone 13)"><Input value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} /></Campo>
      <div className="grid grid-cols-2 gap-2"><Campo rotulo="Armazenamento"><Input value={f.armazenamento} onChange={(e) => setF({ ...f, armazenamento: e.target.value })} /></Campo><Campo rotulo="Cor"><Input value={f.cor} onChange={(e) => setF({ ...f, cor: e.target.value })} /></Campo></div>
      <Campo rotulo="Condição (vazio = original)"><Input value={f.condicao} onChange={(e) => setF({ ...f, condicao: e.target.value })} placeholder="Ex.: tela trocada" /></Campo>
      <div className="grid grid-cols-2 gap-2"><Campo rotulo="Bateria (%)"><Input value={f.bateria} onChange={(e) => setF({ ...f, bateria: e.target.value })} inputMode="numeric" /></Campo><Campo rotulo="Garantia"><Input value={f.garantia} onChange={(e) => setF({ ...f, garantia: e.target.value })} /></Campo></div>
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Disponibilidade"><select value={f.disponibilidade} onChange={(e) => setF({ ...f, disponibilidade: e.target.value as typeof f.disponibilidade })} className="h-10 rounded-md border border-input bg-background px-2 text-sm">{Object.entries(DISP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo rotulo="Prazo de reposição (dias)"><Input value={f.prazo} onChange={(e) => setF({ ...f, prazo: e.target.value })} inputMode="numeric" /></Campo>
      </div>
      <Campo rotulo="Preço de venda à vista (opcional, para comparar com o limite da Parcelex)"><Input value={f.precoVenda} onChange={(e) => setF({ ...f, precoVenda: e.target.value })} inputMode="decimal" /></Campo>
      <fieldset className="grid grid-cols-2 gap-2 rounded-lg border border-dashed border-border p-2">
        <legend className="px-1 text-xs text-muted-foreground">Custo de aquisição (só gestão vê)</legend>
        <Campo rotulo="Custo mínimo"><Input value={f.custoMin} onChange={(e) => setF({ ...f, custoMin: e.target.value })} inputMode="decimal" /></Campo>
        <Campo rotulo="Custo máximo"><Input value={f.custoMax} onChange={(e) => setF({ ...f, custoMax: e.target.value })} inputMode="decimal" /></Campo>
        <Campo rotulo="Fornecedor"><Input value={f.fornecedor} onChange={(e) => setF({ ...f, fornecedor: e.target.value })} /></Campo>
        <Campo rotulo="Data da cotação"><Input type="date" value={f.dataCotacao} onChange={(e) => setF({ ...f, dataCotacao: e.target.value })} /></Campo>
      </fieldset>
      <Campo rotulo="Observações"><Input value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} /></Campo>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} />Ativo (aparece na escada de upgrade)</label>
      {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}
      <Button type="button" onClick={salvar} disabled={pendente}>{pendente ? "Salvando…" : "Salvar"}</Button>
    </div>
  );
}

function FormCondicao({ inicial, aoSalvar }: { inicial: CondicaoLinha | null; aoSalvar: () => void }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const [f, setF] = useState({ modelo: inicial?.modelo ?? "", modalidade: inicial?.modalidade ?? "neoloc", entrada: inicial ? String(inicial.entrada) : "", parcelas: inicial ? String(inicial.parcelas) : "12", valor: inicial ? String(inicial.valorParcela) : "", ativo: inicial?.ativo ?? true });
  function salvar() {
    setErro(null);
    start(async () => {
      const r = await salvarCondicaoAction({ id: inicial?.id, modelo: f.modelo, modalidade: f.modalidade, entrada: Number(f.entrada.replace(",", ".")), parcelas: Number(f.parcelas), valorParcela: Number(f.valor.replace(",", ".")), ativo: f.ativo });
      if (!r.success) return setErro(r.error);
      aoSalvar();
      router.refresh();
    });
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">Atendimentos já escolhidos guardam a condição antiga; a mudança vale para as próximas simulações.</p>
      <Campo rotulo="Modelo"><Input value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} placeholder="iPhone 13" /></Campo>
      <div className="grid grid-cols-3 gap-2">
        <Campo rotulo="Entrada"><Input value={f.entrada} onChange={(e) => setF({ ...f, entrada: e.target.value })} inputMode="decimal" /></Campo>
        <Campo rotulo="Parcelas"><Input value={f.parcelas} onChange={(e) => setF({ ...f, parcelas: e.target.value })} inputMode="numeric" /></Campo>
        <Campo rotulo="Valor parcela"><Input value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} inputMode="decimal" /></Campo>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} />Ativa</label>
      {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}
      <Button type="button" onClick={salvar} disabled={pendente}>{pendente ? "Salvando…" : "Salvar"}</Button>
    </div>
  );
}
