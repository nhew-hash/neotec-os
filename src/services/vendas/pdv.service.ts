import { createClient } from "@/lib/supabase/server";
import { obterCustoItem } from "@/services/estoque/estoque.service";
import { obterSaldoCashback, registrarCashback } from "@/services/cashback/cashback.service";
import { obterAvaliacao } from "@/services/trade-in/aplicacao.service";
import type { PdvVendaValues } from "./pdv.schema";
import { ErroVendaPDV, interpretarErroVenda } from "./desconto";
import type { Venda } from "@/types";

/**
 * Checkout do PDV rápido — venda de balcão, com carrinho de múltiplos
 * itens (aparelho e/ou produto simples misturados) e cliente opcional
 * (venda avulsa). Reaproveita o mesmo padrão de efeitos colaterais já
 * usado em `aprovarOrcamentoEConverterEmVenda` (baixa estoque, gera
 * financeiro, gera garantia se aplicável) — só que pra N itens de uma
 * vez, não 1.
 */
/**
 * Caminho ATÔMICO (Fase B): tudo acontece dentro da função SQL `registrar_venda_pdv`
 * (migration fase265), numa única transação — se qualquer parte falhar, nada é gravado.
 * Só é usado com PDV_VENDA_ATOMICA=1, depois da migration aplicada e validada em teste.
 */
export async function criarVendaPDVAtomica(input: PdvVendaValues): Promise<Venda> {
  const supabase = await createClient();
  const { data: vendaId, error } = await supabase.rpc("registrar_venda_pdv", { p: input });
  if (error) {
    const { codigo, texto } = interpretarErroVenda(error.message);
    throw new ErroVendaPDV(codigo, texto);
  }
  const { data: venda, error: erroBusca } = await supabase.from("vendas").select("*").eq("id", vendaId as string).single();
  if (erroBusca || !venda) throw new Error("Venda registrada, mas não foi possível carregá-la. Confira em Vendas.");
  return venda as Venda;
}

export async function criarVendaPDV(input: PdvVendaValues, usuarioId: string): Promise<Venda> {
  if (process.env.PDV_VENDA_ATOMICA === "1") return criarVendaPDVAtomica(input);

  const supabase = await createClient();

  // Validação válida nos dois caminhos: desconto maior que os itens escondia-se atrás do Math.max(0, ...).
  const brutoDosItens = input.itens.reduce((acc, i) => acc + i.valor * i.quantidade, 0);
  if ((input.desconto ?? 0) > brutoDosItens) throw new Error("O desconto não pode ser maior que o valor dos itens");

  // Valida o cashback usado contra o saldo real do cliente — nunca
  // confia só no que veio do formulário (alguém poderia mandar um
  // valor maior do que realmente tem de saldo).
  if (input.cashback_utilizado > 0) {
    if (!input.cliente_id) throw new Error("Cashback só pode ser usado com um cliente selecionado");
    const saldoAtual = await obterSaldoCashback(input.cliente_id);
    if (input.cashback_utilizado > saldoAtual) {
      throw new Error(`Cliente só tem ${saldoAtual.toFixed(2)} de cashback disponível`);
    }
  }

  // Trade-in como abatimento — igual ao cashback, o valor usado no
  // cálculo é sempre o `valor_aprovado` gravado no banco (nunca um
  // número vindo do formulário). A estimativa calculada pelo cliente no
  // site não vira abatimento sozinha: só uma avaliação já 'aprovado'
  // pela equipe conta aqui — é essa a diferença entre estimativa e
  // aprovação que o módulo de trade-in exige.
  let tradeInValor = 0;
  if (input.trade_in_avaliacao_id) {
    const avaliacao = await obterAvaliacao(input.trade_in_avaliacao_id, supabase);
    if (!avaliacao) throw new Error("Avaliação de trade-in não encontrada");
    if (avaliacao.status !== "aprovado") throw new Error("Só uma avaliação de trade-in já aprovada pela equipe pode ser usada como abatimento");
    if (input.cliente_id && avaliacao.cliente_id && avaliacao.cliente_id !== input.cliente_id) {
      throw new Error("Essa avaliação de trade-in pertence a outro cliente");
    }
    tradeInValor = avaliacao.valor_aprovado ?? avaliacao.valor_calculado;
  }

  // Custo real de cada item, via RPC — igual à venda por orçamento, o
  // vendedor nunca precisa ter acesso de leitura ao custo pra isso funcionar.
  const itensComCusto = await Promise.all(
    input.itens.map(async (item) => ({
      ...item,
      custo: await obterCustoItem({
        produtoId: item.tipo === "produto" ? item.id : undefined,
        aparelhoId: item.tipo === "aparelho" ? item.id : undefined,
      }),
    }))
  );

  const valorBruto = itensComCusto.reduce((acc, i) => acc + i.valor * i.quantidade, 0);
  const valorTotal = Math.max(0, valorBruto - (input.desconto ?? 0) - input.cashback_utilizado - tradeInValor);
  const custoTotal = itensComCusto.reduce((acc, i) => acc + i.custo * i.quantidade, 0);
  const lucro = valorTotal - custoTotal;

  // Pagamento misto — a soma do detalhamento precisa bater com o
  // valor total da venda (nunca sobra, nunca falta). Tolerância de 1
  // centavo pra arredondamento de ponto flutuante.
  if (input.forma_pagamento === "misto") {
    const somaPagamentos = (input.pagamentos ?? []).reduce((acc, p) => acc + p.valor, 0);
    if (Math.abs(somaPagamentos - valorTotal) > 0.01) {
      throw new Error(`A soma dos pagamentos (${somaPagamentos.toFixed(2)}) não bate com o valor total da venda (${valorTotal.toFixed(2)})`);
    }
  }

  // Crédito parcelado: valor a passar na maquininha vem do MOTOR ÚNICO de
  // preços (mesma tabela de taxas da proposta), nunca do formulário.
  let dadosCartao: { parcelas: number; valor_cobrado_cartao: number } | null = null;
  if (input.forma_pagamento === "cartao_credito" && input.parcelas && valorTotal > 0) {
    const { obterPricingEngine } = await import("@/services/precificacao/config-precificacao.service");
    const engine = await obterPricingEngine();
    const opcao = engine.calcular(valorTotal).parcelas.find((p) => p.numero === input.parcelas);
    if (!opcao) throw new Error(`Não há taxa cadastrada para ${input.parcelas}x — cadastre em Configurações → Parcelamento`);
    dadosCartao = { parcelas: input.parcelas, valor_cobrado_cartao: Math.round(opcao.valorTotal * 100) / 100 };
  }

  const linhaVenda = {
    cliente_id: input.cliente_id || null,
    usuario_id: usuarioId,
    valor_total: valorTotal,
    desconto: input.desconto ?? 0,
    lucro,
    canal: "loja_fisica" as const,
    forma_pagamento: input.forma_pagamento,
    status: "concluida",
    indicador_id: input.indicador_id || null,
    cashback_utilizado: input.cashback_utilizado,
    cashback_concedido: input.cashback_concedido,
    trade_in_avaliacao_id: input.trade_in_avaliacao_id ?? null,
    trade_in_valor: tradeInValor,
  };
  let { data: venda, error: erroVenda } = await supabase
    .from("vendas")
    .insert(dadosCartao ? { ...linhaVenda, ...dadosCartao } : linhaVenda)
    .select("*")
    .single();
  // Banco ainda sem a migração fase273 (colunas de parcelas): grava a venda
  // mesmo assim, sem o detalhe do cartão, em vez de travar o caixa.
  if (erroVenda && dadosCartao && /parcelas|valor_cobrado_cartao/.test(erroVenda.message)) {
    ({ data: venda, error: erroVenda } = await supabase.from("vendas").insert(linhaVenda).select("*").single());
  }

  if (erroVenda) throw new Error(`Não foi possível registrar a venda: ${erroVenda.message}`);

  if (input.trade_in_avaliacao_id) {
    await supabase
      .from("avaliacoes_trade_in")
      .update({ status: "convertido_venda", venda_id: venda.id })
      .eq("id", input.trade_in_avaliacao_id);
  }

  if (input.forma_pagamento === "misto" && input.pagamentos) {
    await supabase.from("venda_pagamentos").insert(
      input.pagamentos.map((p) => ({ venda_id: venda.id, metodo: p.metodo, valor: p.valor }))
    );
  }

  // Movimentos de cashback — débito do que foi usado, crédito do que
  // foi concedido nessa compra. Só faz sentido com cliente identificado.
  if (input.cliente_id) {
    if (input.cashback_utilizado > 0) {
      await registrarCashback({ cliente_id: input.cliente_id, tipo: "debito", valor: input.cashback_utilizado, origem: `Usado na venda #${venda.id.slice(0, 8)}` });
    }
    if (input.cashback_concedido > 0) {
      await registrarCashback({ cliente_id: input.cliente_id, tipo: "credito", valor: input.cashback_concedido, origem: `Concedido na venda #${venda.id.slice(0, 8)}` });
    }
  }

  for (const item of itensComCusto) {
    await supabase.from("venda_itens").insert({
      venda_id: venda.id,
      produto_id: item.tipo === "produto" ? item.id : null,
      aparelho_id: item.tipo === "aparelho" ? item.id : null,
      quantidade: item.quantidade,
      valor: item.valor,
      custo: item.custo,
      eh_brinde: item.ehBrinde ?? false,
    });

    if (item.tipo === "aparelho") {
      await supabase.from("aparelhos").update({ status: "vendido" }).eq("id", item.id);
      await supabase.from("movimentos_estoque").insert({
        aparelho_id: item.id,
        tipo: "saida",
        motivo: `Venda #${venda.id.slice(0, 8)}`,
        usuario_id: usuarioId,
      });
    } else {
      await supabase.from("movimentos_estoque").insert({
        produto_id: item.id,
        tipo: "saida",
        quantidade: item.quantidade,
        motivo: `Venda #${venda.id.slice(0, 8)}`,
        usuario_id: usuarioId,
      });
    }
  }

  // Fase 283: liga a venda ao lead do funil (anúncios) e avisa a Conversions API. Nunca trava o caixa.
  if (input.cliente_id) {
    const { vincularVendaAoLeadFunil } = await import("@/services/funis/funis-venda.service");
    await vincularVendaAoLeadFunil({ vendaId: venda.id, clienteId: input.cliente_id, valor: valorTotal });
  }

  await supabase.rpc("registrar_lancamento_financeiro", {
    p_tipo: "entrada",
    p_categoria: "Venda",
    p_valor: valorTotal,
    p_origem_tipo: "venda",
    p_origem_id: venda.id,
    p_usuario_id: usuarioId,
  });

  // Garantia automática só faz sentido com cliente identificado — venda
  // avulsa sem cliente não tem pra quem a garantia valer.
  if (input.garantia_dias && input.cliente_id) {
    const aparelhoPrincipal = itensComCusto.find((i) => i.tipo === "aparelho");
    const fim = new Date();
    fim.setDate(fim.getDate() + input.garantia_dias);
    await supabase.from("garantias").insert({
      cliente_id: input.cliente_id,
      aparelho_id: aparelhoPrincipal?.id ?? null,
      venda_id: venda.id,
      tipo: "produto",
      inicio: new Date().toISOString().slice(0, 10),
      fim: fim.toISOString().slice(0, 10),
    });
  }

  return venda;
}
