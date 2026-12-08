"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingBag, MapPin, Truck, BatteryFull, ShieldCheck, PackageSearch } from "lucide-react";
import { useCarrinho } from "./carrinho-context";
import { formatCurrency } from "@/utils";
import { DestaquePrecoCliente } from "./destaque-preco-cliente";
import { BarraCompraFixa } from "./barra-compra-fixa";
import type { ProdutoLoja, AparelhoDisponivelLoja } from "@/types";
import type { EncomendaLoja } from "@/services/loja/loja-publica.service";
import { Button } from "@/components/ui/button";
import { ofereceBateriaNova, VALOR_BATERIA_NOVA, BATERIA_LIMITE_TROCA } from "@/utils/bateria";

const LABEL_CONDICAO: Record<string, string> = { novo: "Novo", seminovo: "Seminovo", usado: "Usado" };
const LABEL_PECA: Record<string, string> = { tela: "Tela", bateria: "Bateria", carcaca: "Carcaça" };

function corBateria(bateria: number): string {
  if (bateria >= 85) return "text-success-text";
  if (bateria >= 70) return "text-warning-text";
  return "text-danger";
}

interface AdicionarAoCarrinhoProps {
  produto: ProdutoLoja;
  aparelhosDisponiveis: AparelhoDisponivelLoja[];
  pixDescontoPercentual?: number;
  onAparelhoChange?: (aparelhoId: string | null) => void;
  /**
   * Fase 256 — Produto Quente: um único CTA ("não adicionar vários CTAs
   * concorrentes", item 7 do brief). Em vez de "Adicionar ao carrinho" +
   * link separado "Ver carrinho", o botão vira "Comprar agora" e já
   * navega direto pro checkout existente depois de adicionar — mesmo
   * fluxo de carrinho/checkout de sempre por baixo, só muda o rótulo e
   * o destino do clique. Página normal não passa essa prop — comportamento
   * 100% igual ao de antes.
   */
  modoComprarAgora?: boolean;
  /**
   * Fase 277 — seminovo SOB ENCOMENDA (chega em ~2 dias, preço base).
   * Sem unidade disponível: vira a forma principal de comprar (antes a
   * página ficava vazia). Com unidade: aparece como alternativa pra quem
   * quer outra memória/cor.
   */
  encomendas?: EncomendaLoja[];
}

function rotuloEncomenda(e: EncomendaLoja): string {
  return e.armazenamento_gb ? `${e.armazenamento_gb >= 1024 ? `${e.armazenamento_gb / 1024}TB` : `${e.armazenamento_gb}GB`}` : "Memória a combinar";
}

export function AdicionarAoCarrinho({ produto, aparelhosDisponiveis, pixDescontoPercentual = 0, onAparelhoChange, modoComprarAgora = false, encomendas = [] }: AdicionarAoCarrinhoProps) {
  const router = useRouter();
  const { adicionar } = useCarrinho();
  const [aparelhoSelecionadoId, setAparelhoSelecionadoId] = useState<string | null>(aparelhosDisponiveis[0]?.id ?? null);
  const [adicionado, setAdicionado] = useState(false);
  const [bateriaNova, setBateriaNova] = useState(false);
  const [encomendaId, setEncomendaId] = useState<string | null>(encomendas[0]?.id ?? null);
  const [encomendado, setEncomendado] = useState(false);

  function handleSelecionarAparelho(id: string) {
    setAparelhoSelecionadoId(id);
    setBateriaNova(false);
    onAparelhoChange?.(id);
  }

  const temVariantes = aparelhosDisponiveis.length > 0;
  const aparelhoSelecionado = aparelhosDisponiveis.find((a) => a.id === aparelhoSelecionadoId);
  // Bateria abaixo de 78%: o cliente escolhe levar como está ou com
  // bateria nova (100%) por +R$150 — regra em `utils/bateria.ts`.
  const podeTrocarBateria = !!aparelhoSelecionado && aparelhoSelecionado.preco_venda != null && ofereceBateriaNova(aparelhoSelecionado.bateria, aparelhoSelecionado.condicao);
  const acrescimoBateria = podeTrocarBateria && bateriaNova ? VALOR_BATERIA_NOVA : 0;
  const encomendaSelecionada = encomendas.find((e) => e.id === encomendaId) ?? encomendas[0] ?? null;
  // Sem unidade e com encomenda: a compra é a encomenda (o preço do
  // produto, nesse caso, já é o preço base da encomenda — ver Fase 277).
  const soEncomenda = !temVariantes && !!encomendaSelecionada;
  const precoBase = temVariantes ? aparelhoSelecionado?.preco_venda ?? produto.preco_venda : soEncomenda ? encomendaSelecionada.preco_base : produto.preco_venda;
  const precoExibido = precoBase != null ? precoBase + acrescimoBateria : precoBase;
  // Sem preço não se vende: antes o botão aparecia e o item ia para o
  // carrinho valendo R$ 0 (ex.: iPhone 15 Plus sem unidade nem preço).
  const disponivel = precoExibido != null && precoExibido > 0;

  function adicionarEncomenda(e: EncomendaLoja) {
    adicionar({
      tipo: "produto",
      id: produto.id,
      nome: `${produto.nome} ${rotuloEncomenda(e)} seminovo — sob encomenda (${e.prazo_dias} dias)`,
      detalhe: `Sob encomenda · chega em até ${e.prazo_dias} dias · cor a combinar`,
      valor: e.preco_base,
      foto: produto.fotos?.[0] ?? null,
    });
  }

  function handleEncomendarAlternativa() {
    if (!encomendaSelecionada) return;
    adicionarEncomenda(encomendaSelecionada);
    setEncomendado(true);
    setTimeout(() => setEncomendado(false), 2000);
  }

  function handleAdicionar() {
    if (soEncomenda) {
      adicionarEncomenda(encomendaSelecionada);
    } else if (temVariantes && aparelhoSelecionado) {
      adicionar({
        tipo: "aparelho",
        id: aparelhoSelecionado.id,
        nome: acrescimoBateria ? `${produto.nome} (com bateria nova 100%)` : produto.nome,
        detalhe: [aparelhoSelecionado.memoria, aparelhoSelecionado.cor, LABEL_CONDICAO[aparelhoSelecionado.condicao], acrescimoBateria ? "Bateria nova 100%" : null].filter(Boolean).join(" · "),
        valor: (aparelhoSelecionado.preco_venda ?? 0) + acrescimoBateria,
        foto: produto.fotos?.[0] ?? null,
      });
    } else {
      adicionar({ tipo: "produto", id: produto.id, nome: produto.nome, valor: produto.preco_venda ?? 0, foto: produto.fotos?.[0] ?? null });
    }

    if (modoComprarAgora) {
      void import("./loja-tracking-provider").then(({ rastrearComprarAgora }) => rastrearComprarAgora());
      router.push("/loja/carrinho");
      return;
    }

    setAdicionado(true);
    setTimeout(() => setAdicionado(false), 2000);
  }

  return (
    <div className="flex flex-col gap-5">
      {precoExibido != null && (
        <div className="flex flex-col gap-1.5">
          <DestaquePrecoCliente precoVenda={precoExibido} precoLiquidoDesejado={null} produtoId={produto.id} aparelhoId={aparelhoSelecionadoId ?? undefined} />
        </div>
      )}

      {disponivel && !soEncomenda && (
        <span className="flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
          🏪 Retire agora na loja
        </span>
      )}

      {soEncomenda && (
        <div className="flex flex-col gap-2">
          <span className="flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <PackageSearch className="h-3.5 w-3.5" />Sob encomenda · chega em até {encomendaSelecionada.prazo_dias} dias
          </span>
          {encomendas.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {encomendas.map((e) => (
                <Button
                  key={e.id} type="button" variant="outline" size="sm" onClick={() => setEncomendaId(e.id)}
                  className={encomendaSelecionada.id === e.id ? "border-primary bg-primary/5" : undefined}
                >
                  {rotuloEncomenda(e)} · {formatCurrency(e.preco_base)}
                </Button>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Seminovo revisado, {rotuloEncomenda(encomendaSelecionada)}. Sem unidade na loja agora: a gente busca pra você e entrega em mãos ou você retira. Cor e saúde da bateria a gente confirma pelo WhatsApp antes; preço a partir de {formatCurrency(encomendaSelecionada.preco_base)}.
          </p>
        </div>
      )}

      {temVariantes && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Escolha a unidade</span>
          <div className="flex flex-col gap-2">
            {aparelhosDisponiveis.map((a) => (
              <Button
                key={a.id} type="button" variant="outline"
                onClick={() => handleSelecionarAparelho(a.id)}
                className={`h-auto items-center justify-between rounded-xl p-3 text-left font-normal ${
                  aparelhoSelecionadoId === a.id ? "border-primary bg-primary/5 hover:bg-primary/5" : "border-black/[0.08] hover:border-black/20"
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm text-foreground">{[a.memoria, a.cor, LABEL_CONDICAO[a.condicao]].filter(Boolean).join(" · ")}</span>
                  {a.na_loja && <span className="w-fit rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success-text">Na loja · pronta entrega</span>}
                  {a.condicao !== "novo" && a.bateria != null && (
                    <span className={`flex items-center gap-1 text-xs font-medium ${corBateria(a.bateria)}`}>
                      <BatteryFull className="h-3.5 w-3.5" />Saúde da bateria: {a.bateria}%
                    </span>
                  )}
                  {a.pecas_substituidas.length > 0 ? (
                    <span className="text-xs text-muted-foreground">Peças trocadas: {a.pecas_substituidas.map((p) => LABEL_PECA[p] ?? p).join(", ")}</span>
                  ) : (
                    a.condicao !== "novo" && <span className="text-xs text-muted-foreground">Nenhuma peça substituída</span>
                  )}
                  {a.observacoes && <span className="text-xs italic text-muted-foreground">{a.observacoes}</span>}
                </div>
                {a.preco_venda != null && <span className="text-sm font-semibold text-foreground">{formatCurrency(a.preco_venda)}</span>}
              </Button>
            ))}
          </div>
        </div>
      )}

      {podeTrocarBateria && aparelhoSelecionado && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Bateria</span>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button" variant="outline" onClick={() => setBateriaNova(false)}
              className={`h-auto flex-col items-start gap-0.5 rounded-xl p-3 text-left font-normal ${!bateriaNova ? "border-primary bg-primary/5 hover:bg-primary/5" : "border-black/[0.08]"}`}
            >
              <span className="text-sm text-foreground">Como está ({aparelhoSelecionado.bateria}%)</span>
              <span className="text-xs text-muted-foreground">Preço normal</span>
            </Button>
            <Button
              type="button" variant="outline" onClick={() => setBateriaNova(true)}
              className={`h-auto flex-col items-start gap-0.5 rounded-xl p-3 text-left font-normal ${bateriaNova ? "border-primary bg-primary/5 hover:bg-primary/5" : "border-black/[0.08]"}`}
            >
              <span className="flex items-center gap-1 text-sm text-foreground"><BatteryFull className="h-3.5 w-3.5 text-success-text" />Bateria nova 100%</span>
              <span className="text-xs text-muted-foreground">+ {formatCurrency(VALOR_BATERIA_NOVA)} · trocamos antes de entregar</span>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Bateria abaixo de {BATERIA_LIMITE_TROCA}%: você escolhe se leva assim ou com bateria nova.</p>
        </div>
      )}

      {temVariantes && encomendaSelecionada && (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3">
          <p className="text-xs text-muted-foreground">
            Não achou a memória ou a cor? <span className="font-medium text-foreground">Sob encomenda em até {encomendaSelecionada.prazo_dias} dias</span>, a partir de {formatCurrency(encomendaSelecionada.preco_base)} ({rotuloEncomenda(encomendaSelecionada)}).
          </p>
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={handleEncomendarAlternativa}>
            {encomendado ? <Check className="h-3.5 w-3.5" /> : <PackageSearch className="h-3.5 w-3.5" />}
            {encomendado ? "Encomenda no carrinho" : "Encomendar"}
          </Button>
        </div>
      )}

      {!disponivel ? (
        <div className="flex flex-col gap-2 rounded-xl bg-secondary p-4 text-center">
          <p className="text-sm text-muted-foreground">Sem unidade disponível no momento</p>
          <a
            href={`https://wa.me/5534988178338?text=${encodeURIComponent(`Olá! Tenho interesse no ${produto.nome}. Vocês têm disponível?`)}`}
            target="_blank" rel="noopener noreferrer"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Consultar pelo WhatsApp →
          </a>
        </div>
      ) : (
        <BarraCompraFixa nome={produto.nome} preco={precoExibido} rotulo={modoComprarAgora ? "Comprar agora" : adicionado ? "Adicionado!" : "Comprar"} onComprar={handleAdicionar}>
        <Button
          type="button" size="xl" pill
          onClick={handleAdicionar}
          className="shadow-lg shadow-primary/20 hover:opacity-90 hover:bg-primary"
        >
          {modoComprarAgora ? <ShoppingBag className="h-4 w-4" /> : adicionado ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
          {modoComprarAgora ? "Comprar agora" : adicionado ? "Adicionado!" : soEncomenda ? "Reservar encomenda" : "Adicionar ao carrinho"}
        </Button>
        </BarraCompraFixa>
      )}

      {!modoComprarAgora && adicionado && (
        <Button type="button" variant="link" size="sm" onClick={() => router.push("/loja/carrinho")} className="h-auto p-0 font-medium">
          Ver carrinho →
        </Button>
      )}

      <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs text-foreground">Retire na loja em Araguari, ou combine entrega direto pelo WhatsApp na hora de fechar.</p>
        </div>
        <div className="flex items-start gap-3">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs text-foreground">Entrega combinada com a equipe — valor e prazo variam conforme a região.</p>
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs text-foreground">Garantia Neotec — todo aparelho passa por checklist completo antes de sair da loja.</p>
        </div>
      </div>
    </div>
  );
}
