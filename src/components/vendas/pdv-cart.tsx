"use client";

import { useState, useTransition, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus, Minus, Search, UserPlus, Smartphone, Package, X, Gift, ShieldCheck, PackagePlus, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { solicitarAprovacaoDescontoAction, listarMinhasAprovacoesConcedidasAction } from "@/services/vendas/aprovacoes-desconto.actions";
import { finalizarVendaPDVAction, buscarSaldoCashbackAction, listarTradeInsAprovadosClienteAction } from "@/services/vendas/pdv.actions";
import { criarClienteAction } from "@/services/clientes/clientes.actions";
import { CATEGORIAS_APARELHO } from "@/utils/modelo";
import { PricingEngine, type ModoJuros, type TaxaParcela } from "@/services/precificacao/pricing-engine";
import { criarAparelhoRapidoVendaAction } from "@/services/estoque/estoque.actions";
import { formatCurrency, getInitials } from "@/utils";
import type { PdvItemValues, PdvVendaValues, PdvPagamentoValues } from "@/services/vendas/pdv.schema";
import type { Cliente, Produto, Indicador } from "@/types";
import type { AparelhoComProduto } from "@/services/estoque/estoque.service";

const FORMAS_PAGAMENTO = [
  { value: "pix", label: "Pix" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartao_credito", label: "Crédito" },
  { value: "cartao_debito", label: "Débito" },
  { value: "boleto", label: "Boleto" },
  { value: "misto", label: "Misto" },
] as const;

interface PdvCartProps {
  clientes: Cliente[];
  produtos: Produto[];
  aparelhos: AparelhoComProduto[];
  indicadores: Indicador[];
  precificacao?: { modoJuros: ModoJuros; descontoPixPercentual: number; parcelasSemJurosAte?: number | null; taxas: TaxaParcela[] };
}

export function PdvCart({ clientes: clientesIniciais, produtos, aparelhos, indicadores, precificacao }: PdvCartProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  // Aprovação de desconto (só aparece quando a loja ativa a regra de desconto por cargo)
  const [aprovacoesConcedidas, setAprovacoesConcedidas] = useState<{ id: string; valorDesconto: number; percentual: number }[]>([]);
  const [aprovacaoDescontoId, setAprovacaoDescontoId] = useState("");
  const [motivoAprovacao, setMotivoAprovacao] = useState("");
  const [infoAprovacao, setInfoAprovacao] = useState<string | null>(null);

  const [clientes, setClientes] = useState(clientesIniciais);
  const [itens, setItens] = useState<PdvItemValues[]>([]);
  const [clienteId, setClienteId] = useState<string>("");
  const [formaPagamento, setFormaPagamento] = useState<string>("pix");
  const [pagamentosMisto, setPagamentosMisto] = useState<{ metodo: string; valor: string }[]>([
    { metodo: "dinheiro", valor: "" }, { metodo: "pix", valor: "" },
  ]);
  const [desconto, setDesconto] = useState<number>(0);
  const [busca, setBusca] = useState("");

  const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false);
  const [novoClienteNome, setNovoClienteNome] = useState("");
  const [novoClienteWhatsapp, setNovoClienteWhatsapp] = useState("");
  const [novoClienteCpf, setNovoClienteCpf] = useState("");
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [erroCliente, setErroCliente] = useState<string | null>(null);

  const [garantiaDias, setGarantiaDias] = useState<number>(90);
  const [indicadorId, setIndicadorId] = useState<string>("");
  const [cashbackSaldo, setCashbackSaldo] = useState<number>(0);
  const [cashbackUtilizado, setCashbackUtilizado] = useState<number>(0);
  const [cashbackConcedido, setCashbackConcedido] = useState<number>(0);
  const [tradeInsDisponiveis, setTradeInsDisponiveis] = useState<{ id: string; modeloNome: string; valor: number }[]>([]);
  const [tradeInSelecionadoId, setTradeInSelecionadoId] = useState<string>("");

  // Modo de venda — "rápida" esconde a busca de aparelho (só
  // acessório/produto de giro rápido); "aparelho" mostra tudo,
  // incluindo a opção de cadastrar um aparelho novo na hora.
  const [modoVenda, setModoVenda] = useState<"rapida" | "aparelho">("rapida");
  const [mostrarCadastroAparelho, setMostrarCadastroAparelho] = useState(false);
  const [novoAparelhoModelo, setNovoAparelhoModelo] = useState("");
  const [novoAparelhoCategoria, setNovoAparelhoCategoria] = useState("iphone");
  const [novoAparelhoImei, setNovoAparelhoImei] = useState("");
  const [novoAparelhoCor, setNovoAparelhoCor] = useState("");
  const [novoAparelhoMemoria, setNovoAparelhoMemoria] = useState("");
  const [novoAparelhoBateria, setNovoAparelhoBateria] = useState("");
  const [novoAparelhoCondicao, setNovoAparelhoCondicao] = useState<"novo" | "seminovo">("seminovo");
  const [novoAparelhoPreco, setNovoAparelhoPreco] = useState("");
  const [cadastrandoAparelho, setCadastrandoAparelho] = useState(false);
  const [erroCadastroAparelho, setErroCadastroAparelho] = useState<string | null>(null);

  async function handleCadastrarAparelhoRapido() {
    setErroCadastroAparelho(null);
    if (!novoAparelhoModelo.trim()) return setErroCadastroAparelho("Informe o modelo");
    if (!novoAparelhoImei.trim()) return setErroCadastroAparelho("Informe o IMEI");
    if (!novoAparelhoPreco || Number(novoAparelhoPreco) <= 0) return setErroCadastroAparelho("Informe o preço de venda");

    setCadastrandoAparelho(true);
    const result = await criarAparelhoRapidoVendaAction({
      modeloNome: novoAparelhoModelo.trim(),
      categoria: novoAparelhoCategoria,
      imei: novoAparelhoImei.trim(),
      cor: novoAparelhoCor.trim() || undefined,
      memoria: novoAparelhoMemoria.trim() || undefined,
      bateria: novoAparelhoBateria ? Number(novoAparelhoBateria) : undefined,
      condicao: novoAparelhoCondicao,
      preco_venda: Number(novoAparelhoPreco),
    });
    setCadastrandoAparelho(false);

    if (!result.success) return setErroCadastroAparelho(result.error);

    // Adiciona direto no carrinho — não precisa buscar de novo na lista.
    setItens((prev) => [
      ...prev,
      { tipo: "aparelho", id: result.data.id, nome: `${result.data.nome} — ${result.data.imei}`, quantidade: 1, valor: result.data.preco_venda, ehBrinde: false },
    ]);

    setMostrarCadastroAparelho(false);
    setNovoAparelhoModelo(""); setNovoAparelhoImei(""); setNovoAparelhoCor("");
    setNovoAparelhoMemoria(""); setNovoAparelhoBateria(""); setNovoAparelhoPreco("");
  }

  const temAparelho = itens.some((i) => i.tipo === "aparelho");

  // Busca o saldo de cashback toda vez que troca de cliente — zera se
  // desmarcar cliente (venda avulsa não tem cashback pra usar).
  useEffect(() => {
    if (!clienteId) {
      setCashbackSaldo(0);
      setCashbackUtilizado(0);
      setTradeInsDisponiveis([]);
      setTradeInSelecionadoId("");
      return;
    }
    buscarSaldoCashbackAction(clienteId).then((result) => {
      if (result.success) setCashbackSaldo(result.data.saldo);
    });
    listarTradeInsAprovadosClienteAction(clienteId).then((result) => {
      setTradeInsDisponiveis(result.success ? result.data : []);
      setTradeInSelecionadoId("");
    });
  }, [clienteId]);

  const tradeInSelecionado = tradeInsDisponiveis.find((t) => t.id === tradeInSelecionadoId);
  const tradeInValor = tradeInSelecionado?.valor ?? 0;

  const termoBusca = busca.trim().toLowerCase();

  const aparelhosDisponiveis = aparelhos.filter(
    (a) =>
      a.status === "disponivel" &&
      !itens.some((i) => i.tipo === "aparelho" && i.id === a.id) &&
      (termoBusca === "" || `${a.produto?.nome ?? ""} ${a.imei} ${a.cor ?? ""}`.toLowerCase().includes(termoBusca))
  );

  const produtosFiltrados = produtos.filter(
    (p) => termoBusca === "" || p.nome.toLowerCase().includes(termoBusca)
  );

  const subtotal = useMemo(() => itens.reduce((acc, i) => acc + i.valor * i.quantidade, 0), [itens]);
  const total = Math.max(0, subtotal - desconto - cashbackUtilizado - tradeInValor);

  // Crédito: até 18x, com o valor a passar na maquininha calculado pelo MESMO
  // motor da proposta (tabela de taxas de Configurações → Parcelamento).
  const [parcelas, setParcelas] = useState<number>(1);
  const opcoesCartao = useMemo(() => {
    if (!precificacao || total <= 0) return [];
    const engine = new PricingEngine(precificacao.taxas, { modoJuros: precificacao.modoJuros, descontoPixPercentual: precificacao.descontoPixPercentual, parcelasSemJurosAte: precificacao.parcelasSemJurosAte });
    return engine.calcular(total).parcelas;
  }, [precificacao, total]);
  const opcaoCartao = opcoesCartao.find((o) => o.numero === parcelas) ?? null;

  function adicionarAparelho(aparelho: AparelhoComProduto) {
    setItens((prev) => [
      ...prev,
      {
        tipo: "aparelho",
        id: aparelho.id,
        nome: `${aparelho.produto?.nome ?? "Aparelho"} — ${aparelho.imei}`,
        quantidade: 1,
        valor: aparelho.preco_venda ?? 0,
        ehBrinde: false,
      },
    ]);
  }

  function adicionarProduto(produto: Produto) {
    const existente = itens.find((i) => i.tipo === "produto" && i.id === produto.id);
    if (existente) {
      setItens((prev) => prev.map((i) => (i === existente ? { ...i, quantidade: i.quantidade + 1 } : i)));
      return;
    }
    setItens((prev) => [
      ...prev,
      { tipo: "produto", id: produto.id, nome: produto.nome, quantidade: 1, valor: produto.preco_venda ?? 0, ehBrinde: false },
    ]);
  }

  function removerItem(index: number) {
    setItens((prev) => prev.filter((_, i) => i !== index));
  }

  function atualizarItem(index: number, campo: "quantidade" | "valor", valor: number) {
    setItens((prev) => prev.map((item, i) => (i === index ? { ...item, [campo]: Math.max(campo === "quantidade" ? 1 : 0, valor) } : item)));
  }

  function alternarBrinde(index: number) {
    setItens((prev) => prev.map((item, i) => {
      if (i !== index) return item;
      const novoEhBrinde = !item.ehBrinde;
      return { ...item, ehBrinde: novoEhBrinde, valor: novoEhBrinde ? 0 : item.valor };
    }));
  }

  async function handleCriarCliente() {
    setErroCliente(null);
    if (novoClienteNome.trim().length < 2) return setErroCliente("Informe o nome");
    if (!/^\d{10,11}$/.test(novoClienteWhatsapp.replace(/\D/g, ""))) return setErroCliente("WhatsApp inválido — só números, com DDD");

    setSalvandoCliente(true);
    const formData = new FormData();
    formData.set("nome", novoClienteNome.trim());
    formData.set("whatsapp", novoClienteWhatsapp.replace(/\D/g, ""));
    if (novoClienteCpf.trim()) formData.set("cpf", novoClienteCpf.trim());
    const result = await criarClienteAction(formData);
    setSalvandoCliente(false);

    if (!result.success) return setErroCliente(result.error);
    setClientes((prev) => [...prev, result.data]);
    setClienteId(result.data.id);
    setMostrarNovoCliente(false);
    setNovoClienteNome("");
    setNovoClienteWhatsapp("");
    setNovoClienteCpf("");
  }

  function handleFinalizar() {
    setErro(null);
    if (itens.length === 0) return setErro("Adicione pelo menos um item à venda");

    let pagamentosParaEnviar: PdvVendaValues["pagamentos"];
    if (formaPagamento === "misto") {
      const linhasPreenchidas = pagamentosMisto.filter((p) => Number(p.valor) > 0);
      if (linhasPreenchidas.length < 2) return setErro("Pagamento misto precisa de pelo menos 2 formas com valor preenchido");
      const soma = linhasPreenchidas.reduce((acc, p) => acc + Number(p.valor), 0);
      if (Math.abs(soma - total) > 0.01) return setErro(`A soma dos pagamentos (${formatCurrency(soma)}) não bate com o total da venda (${formatCurrency(total)})`);
      pagamentosParaEnviar = linhasPreenchidas.map((p) => ({ metodo: p.metodo as PdvPagamentoValues["metodo"], valor: Number(p.valor) }));
    }

    startTransition(async () => {
      const payload: PdvVendaValues = {
        cliente_id: clienteId || undefined,
        forma_pagamento: formaPagamento as PdvVendaValues["forma_pagamento"],
        pagamentos: pagamentosParaEnviar,
        parcelas: formaPagamento === "cartao_credito" && opcaoCartao ? parcelas : undefined,
        desconto,
        garantia_dias: garantiaDias > 0 ? garantiaDias : undefined,
        indicador_id: indicadorId || undefined,
        cashback_utilizado: cashbackUtilizado,
        cashback_concedido: cashbackConcedido,
        trade_in_avaliacao_id: tradeInSelecionadoId || undefined,
        aprovacao_desconto_id: aprovacaoDescontoId || undefined,
        itens,
      };
      const result = await finalizarVendaPDVAction(payload);

      if (!result.success) {
        if (/^\[(DESCONTO_REQUER_APROVACAO|APROVACAO_INVALIDA)\]/.test(result.error)) {
          const lista = await listarMinhasAprovacoesConcedidasAction();
          if (lista.success) setAprovacoesConcedidas(lista.data);
        }
        return setErro(result.error);
      }
      router.push(`/vendas/${result.data.vendaId}`);
      router.refresh();
    });
  }

  const clienteSelecionado = clientes.find((c) => c.id === clienteId);
  const precisaAprovacao = !!erro && /^\[(DESCONTO_REQUER_APROVACAO|APROVACAO_INVALIDA)\]/.test(erro);

  function pedirAprovacao() {
    setInfoAprovacao(null);
    startTransition(async () => {
      const r = await solicitarAprovacaoDescontoAction(
        { cliente_id: clienteId || undefined, forma_pagamento: formaPagamento as PdvVendaValues["forma_pagamento"], desconto, cashback_utilizado: cashbackUtilizado, cashback_concedido: cashbackConcedido, itens },
        motivoAprovacao,
      );
      setInfoAprovacao(r.success ? "Pedido enviado ao gerente. Quando for aprovado, selecione-o aqui e finalize a venda." : r.error);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-4">
        {/* Cliente */}
        <Card>
          <CardContent className="flex flex-col gap-2 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cliente</p>
            {mostrarNovoCliente ? (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <div className="flex gap-2">
                  <Input placeholder="Nome completo" value={novoClienteNome} onChange={(e) => setNovoClienteNome(e.target.value)} />
                  <Input placeholder="WhatsApp (DDD + número)" value={novoClienteWhatsapp} onChange={(e) => setNovoClienteWhatsapp(e.target.value)} />
                </div>
                <Input
                  placeholder={temAparelho ? "CPF (recomendado ao vender aparelho — nota/garantia)" : "CPF (opcional)"}
                  value={novoClienteCpf}
                  onChange={(e) => setNovoClienteCpf(e.target.value)}
                />
                {erroCliente && <p className="text-xs text-danger">{erroCliente}</p>}
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={handleCriarCliente} disabled={salvandoCliente}>
                    {salvandoCliente ? "Salvando..." : "Adicionar cliente"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setMostrarNovoCliente(false)}>
                    <X className="h-3.5 w-3.5" />Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Select onValueChange={setClienteId} value={clienteId}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Venda avulsa (sem cliente)" /></SelectTrigger>
                  <SelectContent>
                    {clientes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" size="icon" onClick={() => setMostrarNovoCliente(true)} title="Cliente novo">
                  <UserPlus className="h-4 w-4" />
                </Button>
              </div>
            )}
            {clienteSelecionado && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 rounded-md bg-secondary px-2.5 py-1.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                    {getInitials(clienteSelecionado.nome)}
                  </div>
                  <span className="text-xs text-foreground">{clienteSelecionado.nome}</span>
                </div>
                {temAparelho && !clienteSelecionado.cpf && (
                  <p className="text-[11px] text-warning">
                    Cliente sem CPF cadastrado — recomendado informar ao vender aparelho (nota/garantia).
                  </p>
                )}
                {cashbackSaldo > 0 && (
                  <p className="flex items-center gap-1 text-[11px] text-success">
                    <Gift className="h-3 w-3" />Saldo de cashback disponível: {formatCurrency(cashbackSaldo)}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Modo de venda */}
        <Card>
          <CardContent className="flex items-center gap-2 p-3">
            <button
              type="button" onClick={() => setModoVenda("rapida")}
              className={cn("flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors", modoVenda === "rapida" ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:text-foreground")}
            >
              Venda rápida (só acessório/produto)
            </button>
            <button
              type="button" onClick={() => setModoVenda("aparelho")}
              className={cn("flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors", modoVenda === "aparelho" ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:text-foreground")}
            >
              Venda de aparelho
            </button>
          </CardContent>
        </Card>

        {/* Busca de itens */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={modoVenda === "aparelho" ? "Buscar aparelho ou produto (nome, IMEI, cor...)" : "Buscar produto/acessório"}
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-9"
              />
            </div>

            {modoVenda === "aparelho" && (
              <button
                type="button" onClick={() => setMostrarCadastroAparelho((v) => !v)}
                className="flex items-center justify-center gap-1.5 rounded-md border border-dashed border-primary/40 py-2 text-xs font-medium text-primary hover:bg-primary/5"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                {mostrarCadastroAparelho ? "Cancelar cadastro" : "Cadastrar aparelho novo (não está na lista)"}
              </button>
            )}

            {mostrarCadastroAparelho && modoVenda === "aparelho" && (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Modelo (ex: iPhone 13)" list="pdv-modelos-catalogo" autoComplete="off" value={novoAparelhoModelo} onChange={(e) => setNovoAparelhoModelo(e.target.value)} />
                  <datalist id="pdv-modelos-catalogo">
                    {Array.from(new Set(produtos.filter((p) => CATEGORIAS_APARELHO.has(p.categoria)).map((p) => p.nome))).map((nome) => <option key={nome} value={nome} />)}
                  </datalist>
                  <Select value={novoAparelhoCategoria} onValueChange={setNovoAparelhoCategoria}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="iphone">iPhone</SelectItem>
                      <SelectItem value="android">Android</SelectItem>
                      <SelectItem value="ipad">iPad</SelectItem>
                      <SelectItem value="mac">Mac</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="IMEI" value={novoAparelhoImei} onChange={(e) => setNovoAparelhoImei(e.target.value)} />
                  <Select value={novoAparelhoCondicao} onValueChange={(v) => setNovoAparelhoCondicao(v as "novo" | "seminovo")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="seminovo">Seminovo</SelectItem>
                      <SelectItem value="novo">Lacrado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Input placeholder="Cor" value={novoAparelhoCor} onChange={(e) => setNovoAparelhoCor(e.target.value)} />
                  <Input placeholder="Memória (ex: 128GB)" value={novoAparelhoMemoria} onChange={(e) => setNovoAparelhoMemoria(e.target.value)} />
                  {novoAparelhoCondicao === "seminovo" && (
                    <Input placeholder="Bateria %" type="number" value={novoAparelhoBateria} onChange={(e) => setNovoAparelhoBateria(e.target.value)} />
                  )}
                </div>
                <Input placeholder="Preço de venda (R$)" type="number" value={novoAparelhoPreco} onChange={(e) => setNovoAparelhoPreco(e.target.value)} />
                {erroCadastroAparelho && <p className="text-xs text-danger">{erroCadastroAparelho}</p>}
                <Button type="button" size="sm" onClick={handleCadastrarAparelhoRapido} disabled={cadastrandoAparelho}>
                  {cadastrandoAparelho ? "Cadastrando..." : "Cadastrar e adicionar à venda"}
                </Button>
                <p className="text-[10px] text-muted-foreground">Cadastro rápido — sem custo/margem definidos. Ajusta depois em Estoque se precisar do controle de lucro completo.</p>
              </div>
            )}

            {modoVenda === "aparelho" && aparelhosDisponiveis.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <Smartphone className="h-3 w-3" />Aparelhos disponíveis
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {aparelhosDisponiveis.slice(0, 12).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => adicionarAparelho(a)}
                      className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5 text-left transition-colors hover:border-primary hover:bg-primary/5"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="truncate text-xs font-medium text-foreground">{a.produto?.nome}</span>
                        <span className="neotec-id-tag mt-0.5 w-fit">{a.imei}</span>
                      </div>
                      <span className="neotec-dado shrink-0 text-xs font-semibold text-foreground">
                        {a.preco_venda ? formatCurrency(a.preco_venda) : "—"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {produtosFiltrados.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <Package className="h-3 w-3" />Produtos e acessórios
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {produtosFiltrados.slice(0, 12).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => adicionarProduto(p)}
                      className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5 text-left transition-colors hover:border-primary hover:bg-primary/5"
                    >
                      <span className="truncate text-xs font-medium text-foreground">{p.nome}</span>
                      <span className="neotec-dado shrink-0 text-xs font-semibold text-foreground">
                        {p.preco_venda ? formatCurrency(p.preco_venda) : "—"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {aparelhosDisponiveis.length === 0 && produtosFiltrados.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">Nada encontrado pra "{busca}".</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Carrinho + finalização */}
      <Card className="h-fit lg:sticky lg:top-4">
        <CardContent className="flex flex-col gap-3 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Carrinho</p>

          {itens.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Clique num aparelho ou produto pra adicionar.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {itens.map((item, index) => (
                <div key={`${item.tipo}-${item.id}-${index}`} className="flex items-center gap-2 rounded-md border border-border p-2">
                  <span className="flex-1 truncate text-xs text-foreground">{item.nome}</span>
                  {item.tipo === "produto" && (
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => atualizarItem(index, "quantidade", item.quantidade - 1)}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="neotec-dado w-5 text-center text-xs">{item.quantidade}</span>
                      <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => atualizarItem(index, "quantidade", item.quantidade + 1)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                  <button
                    type="button" onClick={() => alternarBrinde(index)}
                    className={cn(
                      "flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium transition-colors",
                      item.ehBrinde ? "border-success bg-success/10 text-success-text" : "border-border text-muted-foreground hover:border-foreground/20"
                    )}
                    title="Marcar como brinde (dado de graça)"
                  >
                    <Gift className="h-3 w-3" />{item.ehBrinde ? "Brinde" : ""}
                  </button>
                  <Input
                    type="number" step="0.01" value={item.valor} disabled={item.ehBrinde}
                    onChange={(e) => atualizarItem(index, "valor", Number(e.target.value) || 0)}
                    className={cn("h-7 w-20 text-xs", item.ehBrinde && "opacity-50")}
                  />
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removerItem(index)}>
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Forma de pagamento</label>
            <div className="grid grid-cols-3 gap-1.5">
              {FORMAS_PAGAMENTO.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFormaPagamento(f.value)}
                  className={cn(
                    "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                    formaPagamento === f.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-foreground/20"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {formaPagamento === "cartao_credito" && (
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-border p-2.5">
                {opcoesCartao.length === 0 ? (
                  <p className="text-[11px] text-warning-text">{total <= 0 ? "Adicione itens para ver as parcelas." : "Tabela de taxas não configurada — cadastre em Configurações → Parcelamento."}</p>
                ) : (
                  <>
                    <label className="text-[11px] font-medium text-muted-foreground">Parcelas na maquininha (até {Math.max(...opcoesCartao.map((o) => o.numero))}x)</label>
                    <Select value={String(parcelas)} onValueChange={(v) => setParcelas(Number(v))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {opcoesCartao.map((o) => (
                          <SelectItem key={o.numero} value={String(o.numero)}>
                            {o.numero}x de {formatCurrency(o.valorParcela)} — total {formatCurrency(o.valorTotal)}{o.temJuros ? "" : " (sem juros)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {opcaoCartao && (
                      <p className="rounded-md bg-secondary px-2 py-1.5 text-xs text-foreground">
                        Passar na maquininha: <strong className="neotec-dado">{formatCurrency(opcaoCartao.valorTotal)}</strong> em {opcaoCartao.numero}x
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {formaPagamento === "misto" && (
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-border p-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Detalha quanto foi em cada forma — a soma precisa bater com o total ({formatCurrency(total)})</p>
                {pagamentosMisto.map((p, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <Select value={p.metodo} onValueChange={(v) => setPagamentosMisto((prev) => prev.map((item, idx) => idx === i ? { ...item, metodo: v } : item))}>
                      <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {FORMAS_PAGAMENTO.filter((f) => f.value !== "misto").map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number" step="0.01" placeholder="Valor" value={p.valor}
                      onChange={(e) => setPagamentosMisto((prev) => prev.map((item, idx) => idx === i ? { ...item, valor: e.target.value } : item))}
                      className="h-8 w-24 text-xs"
                    />
                    {pagamentosMisto.length > 2 && (
                      <button type="button" onClick={() => setPagamentosMisto((prev) => prev.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-danger">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPagamentosMisto((prev) => [...prev, { metodo: "cartao_credito", valor: "" }])}
                  className="flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" />Adicionar forma
                </button>
                {(() => {
                  const soma = pagamentosMisto.reduce((acc, p) => acc + (Number(p.valor) || 0), 0);
                  const bateComTotal = Math.abs(soma - total) <= 0.01;
                  return <p className={cn("text-[11px] font-medium", bateComTotal ? "text-success-text" : "text-warning-text")}>Soma: {formatCurrency(soma)} {bateComTotal ? "✓" : `(falta ${formatCurrency(total - soma)})`}</p>;
                })()}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Desconto (opcional)</label>
            <Input type="number" step="0.01" value={desconto} onChange={(e) => setDesconto(Number(e.target.value) || 0)} />
          </div>

          {temAparelho && (
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <ShieldCheck className="h-3 w-3" />Garantia (dias)
              </label>
              <Input type="number" min={0} value={garantiaDias} onChange={(e) => setGarantiaDias(Number(e.target.value) || 0)} />
            </div>
          )}

          {indicadores.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Indicação (opcional)</label>
              <Select onValueChange={setIndicadorId} value={indicadorId}>
                <SelectTrigger><SelectValue placeholder="Ninguém indicou" /></SelectTrigger>
                <SelectContent>
                  {indicadores.map((ind) => <SelectItem key={ind.id} value={ind.id}>{ind.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {clienteId && tradeInsDisponiveis.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Repeat className="h-3 w-3" />Trade-in aprovado
              </p>
              <Select value={tradeInSelecionadoId || "nenhum"} onValueChange={(v) => setTradeInSelecionadoId(v === "nenhum" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Não usar trade-in nessa venda" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Não usar trade-in nessa venda</SelectItem>
                  {tradeInsDisponiveis.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.modeloNome} — {formatCurrency(t.valor)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {clienteId && (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Gift className="h-3 w-3" />Cashback
              </p>
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] text-muted-foreground">Usar do saldo (máx. {formatCurrency(cashbackSaldo)})</label>
                <Input
                  type="number" step="0.01" min={0} max={cashbackSaldo} value={cashbackUtilizado}
                  onChange={(e) => setCashbackUtilizado(Math.min(cashbackSaldo, Math.max(0, Number(e.target.value) || 0)))}
                  disabled={cashbackSaldo === 0}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] text-muted-foreground">Conceder nessa compra</label>
                <Input type="number" step="0.01" min={0} value={cashbackConcedido} onChange={(e) => setCashbackConcedido(Number(e.target.value) || 0)} />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="neotec-dado">{formatCurrency(subtotal)}</span>
            </div>
            {desconto > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Desconto</span>
                <span className="neotec-dado text-danger">-{formatCurrency(desconto)}</span>
              </div>
            )}
            {cashbackUtilizado > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Cashback usado</span>
                <span className="neotec-dado text-danger">-{formatCurrency(cashbackUtilizado)}</span>
              </div>
            )}
            {tradeInValor > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Trade-in ({tradeInSelecionado?.modeloNome})</span>
                <span className="neotec-dado text-danger">-{formatCurrency(tradeInValor)}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <span className="font-medium text-foreground">Total</span>
              <span className="neotec-dado font-display text-xl font-semibold text-foreground">{formatCurrency(total)}</span>
            </div>
          </div>

          {erro && <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{erro}</p>}
          {precisaAprovacao && (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3 text-sm">
              <p className="font-medium">Este desconto precisa da aprovação do gerente</p>
              {aprovacoesConcedidas.length > 0 && (
                <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={aprovacaoDescontoId} onChange={(e) => { setAprovacaoDescontoId(e.target.value); setErro(null); }}>
                  <option value="">Usar uma aprovação já concedida…</option>
                  {aprovacoesConcedidas.map((a) => (
                    <option key={a.id} value={a.id}>{`Desconto até ${formatCurrency(a.valorDesconto)} (${a.percentual}%)`}</option>
                  ))}
                </select>
              )}
              <Input placeholder="Motivo do desconto (o gerente vai ver)" value={motivoAprovacao} onChange={(e) => setMotivoAprovacao(e.target.value)} />
              <Button type="button" variant="outline" disabled={isPending || desconto <= 0} onClick={pedirAprovacao}>Pedir aprovação ao gerente</Button>
              {infoAprovacao && <p className="text-xs text-muted-foreground">{infoAprovacao}</p>}
            </div>
          )}

          <Button onClick={handleFinalizar} disabled={isPending || itens.length === 0} size="lg">
            {isPending ? "Finalizando..." : "Finalizar venda"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
