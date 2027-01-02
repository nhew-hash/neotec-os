"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarTelefone, telefoneValido } from "@/lib/telefone";
import type { ActionResult } from "@/types";
import {
  bloqueioTransicao, chaveModelo, comporEntrada, cpfValido, formatarCpf, soDigitos, ROTULO_STATUS, STATUS,
  type StatusAtendimento,
} from "./regras";
import { TEXTO_CONSENTIMENTO, VERSAO_CONSENTIMENTO } from "./consentimento";

const EQUIPE = ["admin", "gerente", "vendedor"] as const;
const GESTAO = ["admin", "gerente"] as const;
const uuid = z.string().uuid();
const dinheiro = z.coerce.number().min(0).max(1_000_000);

type Supa = Awaited<ReturnType<typeof createClient>>;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function falha(err: unknown, padrao: string): { success: false; error: string } {
  return { success: false, error: err instanceof Error ? err.message : padrao };
}

function revalidar(id?: string) {
  revalidatePath("/crediario");
  if (id) revalidatePath(`/crediario/atendimentos/${id}`);
}

async function evento(supabase: Supa, atendimentoId: string, tipo: string, descricao: string, extra?: { de?: string | null; para?: string | null; dados?: unknown }) {
  const { error } = await supabase.from("ci_eventos").insert({
    atendimento_id: atendimentoId, tipo, descricao,
    status_de: extra?.de ?? null, status_para: extra?.para ?? null, dados: extra?.dados ?? null,
  });
  if (error) throw new Error(`Não foi possível registrar na linha do tempo: ${error.message}`);
}

/** Lê o atendimento com a RLS de quem pediu (vendedor só enxerga os próprios). */
async function lerAtendimento(supabase: Supa, id: string) {
  if (!uuid.safeParse(id).success) throw new Error("Atendimento inválido.");
  const { data, error } = await supabase.from("ci_atendimentos").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Atendimento não encontrado (ou é de outra pessoa).");
  return data as Record<string, unknown> & { id: string; status: StatusAtendimento; cliente_id: string };
}

async function atualizar(supabase: Supa, id: string, campos: Record<string, unknown>) {
  const { data, error } = await supabase.from("ci_atendimentos").update({ ...campos, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("Sem permissão para alterar este atendimento.");
}

/** Contexto para validar mudança de etapa (1ª parcela vem do financeiro, lido pelo servidor). */
async function contextoTransicao(a: Record<string, unknown>) {
  let primeiraParcelaPendente = false;
  if (a.exige_primeira_parcela) {
    const { data, error } = await createAdminClient().from("ci_recebimentos").select("id").eq("atendimento_id", a.id as string).eq("natureza", "primeira_parcela").eq("confirmado", true).limit(1);
    if (error) throw new Error(error.message);
    primeiraParcelaPendente = !data || data.length === 0;
  }
  return {
    aprovado: a.parcelex_resultado === "aprovado" || a.neoloc_resultado === "aprovado",
    consentimento: !!a.consentimento_aceito_em,
    contratoAssinado: a.contrato_status === "assinado",
    primeiraParcelaPendente,
    usadoPendente: !!a.tem_usado && !a.usado_recebido_em,
    aparelhoRecebido: !!a.aparelho_recebido_em,
  };
}

async function mudarStatus(supabase: Supa, a: Record<string, unknown> & { id: string; status: StatusAtendimento }, para: StatusAtendimento, descricao?: string, extra: Record<string, unknown> = {}) {
  const bloqueio = bloqueioTransicao(a.status, para, await contextoTransicao({ ...a, ...extra }));
  if (bloqueio) throw new Error(bloqueio);
  await atualizar(supabase, a.id, { ...extra, status: para });
  await evento(supabase, a.id, "status", descricao ?? `${ROTULO_STATUS[a.status]} → ${ROTULO_STATUS[para]}`, { de: a.status, para });
}

// ---------------------------------------------------------------------------
// 1) Cadastro do cliente e início do atendimento
// ---------------------------------------------------------------------------

export type ClienteCpf = { id: string; nome: string; whatsapp: string | null; cep: string | null; numero: string | null; profissao: string | null; renda: number | null; atendimentoAbertoId: string | null };

/** Procura o cliente pelo CPF (com ou sem pontuação) para não duplicar cadastro. */
export async function buscarClientePorCpfAction(cpf: string): Promise<ActionResult<ClienteCpf | null>> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!cpfValido(cpf)) return { success: false, error: "CPF inválido." };
  try {
    const supabase = await createClient();
    const d = soDigitos(cpf);
    const { data, error } = await supabase.from("clientes").select("id, nome, whatsapp, cep, numero, profissao, renda_declarada").or(`cpf.eq.${d},cpf.eq.${formatarCpf(d)}`).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: true, data: null };
    const { data: aberto } = await supabase.from("ci_atendimentos").select("id").eq("cliente_id", data.id).not("status", "in", "(venda_concluida,cancelado,recusado)").limit(1).maybeSingle();
    return { success: true, data: { id: data.id, nome: data.nome, whatsapp: data.whatsapp, cep: data.cep, numero: data.numero, profissao: data.profissao, renda: data.renda_declarada != null ? Number(data.renda_declarada) : null, atendimentoAbertoId: aberto?.id ?? null } };
  } catch (err) {
    return falha(err, "Não foi possível buscar o CPF.");
  }
}

const cadastroSchema = z.object({
  nome: z.string().trim().min(5, "Informe o nome completo.").max(120),
  cpf: z.string().refine(cpfValido, "CPF inválido."),
  whatsapp: z.string().transform(normalizarTelefone).refine(telefoneValido, "Telefone/WhatsApp inválido (DDD + número)."),
  cep: z.string().transform(soDigitos).refine((v) => v.length === 8, "CEP inválido."),
  numero: z.string().trim().min(1, "Informe o número da residência.").max(20),
  carteiraAssinada: z.boolean({ required_error: "Informe se trabalha com carteira assinada." }),
  profissao: z.string().trim().max(80).optional(),
  renda: dinheiro.optional().nullable(),
  observacoes: z.string().trim().max(1000).optional(),
});

/**
 * Cadastra (ou reaproveita pelo CPF) o cliente e abre o atendimento. Se o
 * cliente já tem um atendimento em aberto, devolve esse — duas simulações ao
 * mesmo tempo para o mesmo CPF não viram dois atendimentos (índice único no banco).
 */
export async function iniciarAtendimentoAction(input: unknown): Promise<ActionResult<{ id: string; existente: boolean }>> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = cadastroSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const c = parsed.data;
  try {
    const supabase = await createClient();
    const d = soDigitos(c.cpf);
    const { data: porCpf, error: e1 } = await supabase.from("clientes").select("id, whatsapp").or(`cpf.eq.${d},cpf.eq.${formatarCpf(d)}`).limit(1).maybeSingle();
    if (e1) throw new Error(e1.message);
    let clienteId = porCpf?.id ?? null;
    if (!clienteId) {
      // O WhatsApp é único no cadastro: se já existe cliente com ele e outro CPF, não mistura pessoas.
      const { data: porFone, error: e2 } = await supabase.from("clientes").select("id, cpf").eq("whatsapp", c.whatsapp).maybeSingle();
      if (e2) throw new Error(e2.message);
      if (porFone) {
        if (porFone.cpf && soDigitos(porFone.cpf) !== d) return { success: false, error: "Este WhatsApp já está no cadastro de outro cliente (CPF diferente). Confira os dados." };
        clienteId = porFone.id;
      }
    }
    const dadosCliente = { nome: c.nome, cpf: formatarCpf(d), cep: c.cep, numero: c.numero, profissao: c.profissao || null, renda_declarada: c.renda ?? null, tipo_renda: c.carteiraAssinada ? "clt" : null };
    if (clienteId) {
      // Completa o cadastro existente sem apagar o que já havia.
      const { data: atual } = await supabase.from("clientes").select("cpf, cep, numero, profissao, renda_declarada").eq("id", clienteId).maybeSingle();
      const completar: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dadosCliente)) if (v != null && v !== "" && (atual as Record<string, unknown> | null)?.[k] == null) completar[k] = v;
      if (Object.keys(completar).length > 0) {
        const { error } = await supabase.from("clientes").update(completar).eq("id", clienteId);
        if (error) throw new Error(`Não foi possível completar o cadastro: ${error.message}`);
      }
    } else {
      const { data: novo, error } = await supabase.from("clientes").insert({ ...dadosCliente, whatsapp: c.whatsapp, origem: "loja_fisica" }).select("id").single();
      if (error || !novo) throw new Error(`Não foi possível cadastrar o cliente: ${error?.message}`);
      clienteId = novo.id;
    }

    const { data: aberto } = await supabase.from("ci_atendimentos").select("id").eq("cliente_id", clienteId).not("status", "in", "(venda_concluida,cancelado,recusado)").limit(1).maybeSingle();
    if (aberto) return { success: true, data: { id: aberto.id, existente: true } };

    const { data: at, error: e3 } = await supabase.from("ci_atendimentos").insert({
      cliente_id: clienteId, vendedor_id: auth.userId, status: "aguardando_escolha_proposta",
      carteira_assinada: c.carteiraAssinada, profissao: c.profissao || null, renda_mensal: c.renda ?? null, observacoes: c.observacoes || null,
    }).select("id").single();
    if (e3) {
      if (e3.code === "23505") {
        // Outro vendedor abriu no mesmo instante: usa o que já existe.
        const { data: outro } = await createAdminClient().from("ci_atendimentos").select("id").eq("cliente_id", clienteId).not("status", "in", "(venda_concluida,cancelado,recusado)").limit(1).maybeSingle();
        return outro ? { success: false, error: "Este cliente já tem um atendimento em aberto com outra pessoa da equipe." } : falha(e3, "Não foi possível abrir o atendimento.");
      }
      throw new Error(e3.message);
    }
    await evento(supabase, at.id, "inicio", "Atendimento iniciado e cadastro do cliente conferido.", { para: "aguardando_escolha_proposta" });
    revalidar();
    return { success: true, data: { id: at.id, existente: false } };
  } catch (err) {
    return falha(err, "Não foi possível iniciar o atendimento.");
  }
}

// ---------------------------------------------------------------------------
// 2) Poder de compra
// ---------------------------------------------------------------------------

const usadoSchema = z.object({
  marca: z.string().trim().max(40).default("Apple"),
  modelo: z.string().trim().min(2, "Informe o modelo do usado.").max(60),
  armazenamento: z.string().trim().max(20).optional(),
  cor: z.string().trim().max(30).optional(),
  bateria: z.coerce.number().int().min(0).max(100).optional().nullable(),
  tela: z.string().trim().max(60).optional(),
  carcaca: z.string().trim().max(60).optional(),
  faceId: z.string().trim().max(40).optional(),
  cameras: z.string().trim().max(60).optional(),
  imei: z.string().trim().max(20).optional(),
  observacoes: z.string().trim().max(500).optional(),
});

const orcamentoSchema = z.object({
  entradaDinheiro: dinheiro,
  temUsado: z.boolean(),
  usado: usadoSchema.optional().nullable(),
  usadoValor: dinheiro.default(0),
  capacidadeMensal: dinheiro.refine((v) => v > 0, "Informe quanto o cliente consegue pagar por mês."),
});

export async function salvarOrcamentoAction(id: string, input: unknown): Promise<ActionResult<{ entradaTotal: number; exigePrimeiraParcela: boolean }>> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = orcamentoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const o = parsed.data;
  if (o.temUsado && (!o.usado || o.usadoValor <= 0)) return { success: false, error: "Preencha o aparelho usado e o valor aprovado na avaliação." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (!["atendimento_iniciado", "cadastro_incompleto", "aguardando_escolha_proposta", "simulacao_concluida"].includes(a.status)) {
      return { success: false, error: "Depois de enviar para análise, o orçamento não muda por aqui. Cancele e faça uma nova simulação." };
    }
    const entrada = comporEntrada({ dinheiro: o.entradaDinheiro, usado: o.temUsado ? o.usadoValor : 0 });
    await atualizar(supabase, id, {
      entrada_dinheiro: entrada.dinheiro, tem_usado: o.temUsado, usado: o.temUsado ? o.usado : null, usado_valor: entrada.usado,
      composicao_entrada: entrada.composicao, capacidade_mensal: o.capacidadeMensal, status: "aguardando_escolha_proposta",
    });
    await evento(supabase, id, "orcamento", `Orçamento: entrada ${brl(entrada.total)} (dinheiro ${brl(entrada.dinheiro)} + usado ${brl(entrada.usado)}), até ${brl(o.capacidadeMensal)}/mês.`);
    revalidar(id);
    return { success: true, data: { entradaTotal: entrada.total, exigePrimeiraParcela: entrada.exigePrimeiraParcela } };
  } catch (err) {
    return falha(err, "Não foi possível salvar o orçamento.");
  }
}

// ---------------------------------------------------------------------------
// 3) Escolha da proposta (cópia da condição vigente)
// ---------------------------------------------------------------------------

export async function escolherPropostaAction(id: string, input: { aparelhoId: string; modalidade: "neoloc" | "parcelex" }): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!uuid.safeParse(input.aparelhoId).success || !["neoloc", "parcelex"].includes(input.modalidade)) return { success: false, error: "Proposta inválida." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (!["aguardando_escolha_proposta", "simulacao_concluida", "aguardando_escolha_modalidade"].includes(a.status)) return { success: false, error: "Esta etapa já passou da escolha da proposta." };
    const { data: ap, error } = await supabase.from("ci_aparelhos").select("id, modelo, armazenamento, cor, condicao, tipo, disponibilidade, garantia").eq("id", input.aparelhoId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!ap) return { success: false, error: "Aparelho não encontrado." };
    const descricao = [ap.modelo, ap.armazenamento, ap.cor, ap.condicao ? `(${ap.condicao})` : null].filter(Boolean).join(" ");
    let snapshot: Record<string, unknown> | null = null;
    if (input.modalidade === "neoloc") {
      const { data: conds, error: e2 } = await supabase.from("ci_condicoes").select("id, modelo, entrada, parcelas, valor_parcela, vigente_desde").eq("modalidade", "neoloc").eq("ativo", true);
      if (e2) throw new Error(e2.message);
      const c = (conds ?? []).find((x) => chaveModelo(x.modelo) === chaveModelo(ap.modelo));
      if (!c) return { success: false, error: "Este aparelho não tem condição NeoLoc cadastrada." };
      snapshot = { condicao_id: c.id, modelo: c.modelo, entrada: Number(c.entrada), parcelas: c.parcelas, valor_parcela: Number(c.valor_parcela), vigente_desde: c.vigente_desde, copiado_em: new Date().toISOString() };
    }
    const entrada = comporEntrada({ dinheiro: Number(a.entrada_dinheiro ?? 0), usado: Number(a.usado_valor ?? 0) }, input.modalidade);
    await atualizar(supabase, id, {
      modalidade: input.modalidade, aparelho_ci_id: ap.id, aparelho_descricao: descricao, condicao_snapshot: snapshot,
      exige_primeira_parcela: entrada.exigePrimeiraParcela, status: "simulacao_concluida",
      aparelho_situacao: ap.disponibilidade === "em_estoque" ? "em_estoque" : "aguardando_fornecedor",
    });
    await evento(supabase, id, "proposta", `Proposta escolhida: ${descricao} — ${input.modalidade === "neoloc" ? `NeoLoc (entrada ${brl(Number(snapshot!.entrada))}, ${snapshot!.parcelas}x ${brl(Number(snapshot!.valor_parcela))})` : "Parcelex (valores conforme retorno da plataforma)"}.`, { de: a.status, para: "simulacao_concluida" });
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível salvar a proposta.");
  }
}

// ---------------------------------------------------------------------------
// 4) Autorização do cliente (LGPD) — link que o cliente abre no celular
// ---------------------------------------------------------------------------

export async function pedirAutorizacaoAction(id: string): Promise<ActionResult<{ link: string; mensagem: string; whatsapp: string | null }>> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (!a.modalidade) return { success: false, error: "Escolha a proposta antes de pedir a autorização." };
    if (a.status === "simulacao_concluida") await mudarStatus(supabase, a, "aguardando_autorizacao", "Link de autorização gerado para o cliente.");
    const { data: cli } = await supabase.from("clientes").select("nome, whatsapp").eq("id", a.cliente_id).maybeSingle();
    const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://neotecbrasil.com";
    const link = `${base}/autorizar-credito/${a.consentimento_token as string}`;
    const nome = (cli?.nome ?? "").split(" ")[0];
    const mensagem = `Olá${nome ? `, ${nome}` : ""}! Para seguirmos com a sua proposta na Neotec, confirme seus dados e autorize a análise de crédito neste link: ${link}`;
    revalidar(id);
    return { success: true, data: { link, mensagem, whatsapp: cli?.whatsapp ?? null } };
  } catch (err) {
    return falha(err, "Não foi possível gerar o link.");
  }
}

/** Página pública do cliente: só dados mínimos, pelo token (sem login). */
export async function dadosAutorizacaoPublica(token: string) {
  if (!uuid.safeParse(token).success) return null;
  const { data } = await createAdminClient().from("ci_atendimentos")
    .select("status, aparelho_descricao, consentimento_aceito_em, consentimento_recusado_em, cliente:clientes(nome, cpf)")
    .eq("consentimento_token", token).maybeSingle();
  if (!data) return null;
  const cliente = data.cliente as unknown as { nome: string; cpf: string | null } | null;
  return {
    primeiroNome: (cliente?.nome ?? "").split(" ")[0],
    cpfFinal: soDigitos(cliente?.cpf).slice(-2),
    aparelho: data.aparelho_descricao,
    aceito: !!data.consentimento_aceito_em,
    recusado: !!data.consentimento_recusado_em,
    cancelado: data.status === "cancelado",
    texto: TEXTO_CONSENTIMENTO,
    versao: VERSAO_CONSENTIMENTO,
  };
}

export async function responderAutorizacaoAction(token: string, input: { aceita: boolean; cpfInicio: string }): Promise<ActionResult<{ aceito: boolean }>> {
  if (!uuid.safeParse(token).success) return { success: false, error: "Link inválido." };
  try {
    const admin = createAdminClient();
    const { data: a, error } = await admin.from("ci_atendimentos").select("id, status, consentimento_aceito_em, cliente:clientes(cpf)").eq("consentimento_token", token).maybeSingle();
    if (error) throw new Error(error.message);
    if (!a || a.status === "cancelado") return { success: false, error: "Link inválido ou atendimento encerrado." };
    if (a.consentimento_aceito_em) return { success: true, data: { aceito: true } };
    // Confirmação de identidade simples: os 3 primeiros dígitos do CPF.
    const cpf = soDigitos((a.cliente as unknown as { cpf: string | null } | null)?.cpf);
    if (input.aceita && (cpf.length !== 11 || soDigitos(input.cpfInicio) !== cpf.slice(0, 3))) return { success: false, error: "Os 3 primeiros números do CPF não conferem." };
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
    const agora = new Date().toISOString();
    const campos = input.aceita
      ? { consentimento_aceito_em: agora, consentimento_recusado_em: null, consentimento_texto_versao: VERSAO_CONSENTIMENTO, consentimento_ip: ip, consentimento_user_agent: (h.get("user-agent") ?? "").slice(0, 300), ...(a.status === "aguardando_autorizacao" ? { status: "analise_em_andamento" } : {}) }
      : { consentimento_recusado_em: agora, consentimento_ip: ip, consentimento_user_agent: (h.get("user-agent") ?? "").slice(0, 300) };
    const { error: e2 } = await admin.from("ci_atendimentos").update({ ...campos, updated_at: agora }).eq("id", a.id);
    if (e2) throw new Error(e2.message);
    const { error: e3 } = await admin.from("ci_eventos").insert({
      atendimento_id: a.id, tipo: "consentimento", usuario_id: null,
      descricao: input.aceita ? `Cliente autorizou a análise de crédito pelo link (texto ${VERSAO_CONSENTIMENTO}).` : "Cliente NÃO autorizou a análise de crédito pelo link.",
      status_de: a.status, status_para: input.aceita && a.status === "aguardando_autorizacao" ? "analise_em_andamento" : null, dados: { ip },
    });
    if (e3) throw new Error(e3.message);
    revalidar(a.id);
    return { success: true, data: { aceito: input.aceita } };
  } catch (err) {
    return falha(err, "Não foi possível registrar a resposta.");
  }
}

// ---------------------------------------------------------------------------
// 5) Resultado da análise — sempre o retorno REAL (registrado por quem consultou)
// ---------------------------------------------------------------------------

const parcelexSchema = z.object({
  resultado: z.enum(["aprovado", "recusado", "pendente"]),
  limite: dinheiro.optional().nullable(),
  entradaExigida: dinheiro.optional().nullable(),
  parcelas: z.coerce.number().int().min(1).max(48).optional().nullable(),
  valorParcela: dinheiro.optional().nullable(),
  referencia: z.string().trim().min(3, "Informe o número/protocolo da proposta na Parcelex.").max(80),
  observacao: z.string().trim().max(500).optional(),
});

/**
 * Não há integração automática com a Parcelex neste sistema (sem API/credencial):
 * quem consultou na plataforma registra aqui o resultado, com o protocolo —
 * fica auditado (quem, quando). Nada é simulado.
 */
export async function registrarParcelexAction(id: string, input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = parcelexSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const p = parsed.data;
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (a.modalidade !== "parcelex") return { success: false, error: "Este atendimento não é Parcelex." };
    if (!a.consentimento_aceito_em) return { success: false, error: "Falta a autorização do cliente para a consulta de crédito." };
    const campos = {
      parcelex_resultado: p.resultado, parcelex_limite: p.limite ?? null, parcelex_entrada_exigida: p.entradaExigida ?? null,
      parcelex_parcelas: p.parcelas ?? null, parcelex_valor_parcela: p.valorParcela ?? null, parcelex_referencia: p.referencia,
      parcelex_observacao: p.observacao || null, parcelex_registrado_por: auth.userId, parcelex_registrado_em: new Date().toISOString(),
    };
    const para: StatusAtendimento = p.resultado === "aprovado" ? "aprovado" : p.resultado === "recusado" ? "recusado" : "analise_em_andamento";
    if (para !== a.status) await mudarStatus(supabase, a, para, `Retorno da Parcelex registrado: ${p.resultado} (protocolo ${p.referencia}).`, campos);
    else { await atualizar(supabase, id, campos); await evento(supabase, id, "parcelex", `Retorno da Parcelex atualizado (protocolo ${p.referencia}).`); }
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível registrar o retorno da Parcelex.");
  }
}

/** NeoLoc: aprovação interna da gerência. */
export async function decidirNeolocAction(id: string, input: { aprovar: boolean; motivo: string }): Promise<ActionResult> {
  const auth = await exigirCargo(GESTAO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!input.aprovar && !input.motivo?.trim()) return { success: false, error: "Informe o motivo da recusa." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (a.modalidade !== "neoloc") return { success: false, error: "Este atendimento não é NeoLoc." };
    if (!a.consentimento_aceito_em) return { success: false, error: "Falta a autorização do cliente para a consulta de crédito." };
    const campos = { neoloc_resultado: input.aprovar ? "aprovado" : "recusado", neoloc_decidido_por: auth.userId, neoloc_decidido_em: new Date().toISOString(), neoloc_motivo: input.motivo?.trim() || null };
    await mudarStatus(supabase, a, input.aprovar ? "aprovado" : "recusado", input.aprovar ? "NeoLoc aprovado pela gerência." : `NeoLoc recusado: ${input.motivo.trim()}`, campos);
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível registrar a decisão.");
  }
}

// ---------------------------------------------------------------------------
// 6) Etapas seguintes (validadas) e cancelamento
// ---------------------------------------------------------------------------

export async function mudarEtapaAction(id: string, para: string, observacao?: string): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!(STATUS as readonly string[]).includes(para)) return { success: false, error: "Etapa inválida." };
  if (para === "cancelado") return { success: false, error: "Use o cancelamento (com motivo)." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    await mudarStatus(supabase, a, para as StatusAtendimento, observacao?.trim() ? `${ROTULO_STATUS[a.status]} → ${ROTULO_STATUS[para as StatusAtendimento]}: ${observacao.trim()}` : undefined);
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível mudar a etapa.");
  }
}

export async function cancelarAtendimentoAction(id: string, motivo: string): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!motivo?.trim()) return { success: false, error: "Informe o motivo do cancelamento." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    await mudarStatus(supabase, a, "cancelado", `Cancelado: ${motivo.trim()}`, { cancelado_motivo: motivo.trim() });
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível cancelar.");
  }
}

// ---------------------------------------------------------------------------
// 7) Contrato
// ---------------------------------------------------------------------------

const contratoSchema = z.object({
  status: z.enum(["enviado", "assinado", "recusado"]),
  referencia: z.string().trim().max(120).optional(),
  documentoUrl: z.string().trim().url("Link do documento inválido.").max(500).optional().or(z.literal("")),
});

export async function atualizarContratoAction(id: string, input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = contratoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const c = parsed.data;
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    const aprovado = a.parcelex_resultado === "aprovado" || a.neoloc_resultado === "aprovado";
    if (!aprovado) return { success: false, error: "O contrato só existe depois da aprovação." };
    if (c.status === "assinado" && !c.referencia) return { success: false, error: "Informe o identificador do contrato assinado." };
    const agora = new Date().toISOString();
    const campos: Record<string, unknown> = { contrato_status: c.status, contrato_referencia: c.referencia || (a.contrato_referencia as string | null), contrato_documento_url: c.documentoUrl || (a.contrato_documento_url as string | null) };
    if (c.status === "enviado") campos.contrato_enviado_em = agora;
    if (c.status === "assinado") campos.contrato_assinado_em = agora;
    const descricao = c.status === "enviado" ? "Contrato enviado para assinatura." : c.status === "assinado" ? `Contrato assinado (${c.referencia}).` : "Cliente não assinou o contrato.";
    const para: StatusAtendimento | null = c.status === "enviado" && ["aprovado", "aguardando_pagamento"].includes(a.status) ? "aguardando_assinatura" : c.status === "assinado" ? "contrato_assinado" : null;
    if (para && para !== a.status) await mudarStatus(supabase, a, para, descricao, campos);
    else { await atualizar(supabase, id, campos); await evento(supabase, id, "contrato", descricao); }
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível atualizar o contrato.");
  }
}

// ---------------------------------------------------------------------------
// 8) Aparelho novo: estoque e encomenda
// ---------------------------------------------------------------------------

const encomendaSchema = z.object({
  situacao: z.enum(["em_estoque", "reservado", "aguardando_fornecedor", "encomendado", "recebido", "entregue"]),
  fornecedor: z.string().trim().max(80).optional(),
  pedidoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  previsaoChegada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  observacao: z.string().trim().max(500).optional(),
});

export async function atualizarEncomendaAction(id: string, input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = encomendaSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const e = parsed.data;
  if (e.situacao === "entregue") return { success: false, error: "A entrega é registrada em “Entregar ao cliente”." };
  if (e.situacao === "encomendado" && (!e.fornecedor || !e.pedidoEm)) return { success: false, error: "Para encomendar, informe fornecedor e data do pedido." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    const campos: Record<string, unknown> = {
      aparelho_situacao: e.situacao, fornecedor: e.fornecedor || (a.fornecedor as string | null), pedido_em: e.pedidoEm || (a.pedido_em as string | null),
      previsao_chegada: e.previsaoChegada || null, encomenda_obs: e.observacao || null, encomenda_responsavel_id: auth.userId,
    };
    if (e.situacao === "recebido") campos.aparelho_recebido_em = new Date().toISOString();
    const descricao = e.situacao === "recebido" ? "Aparelho novo chegou na loja." : e.situacao === "encomendado" ? `Aparelho encomendado (${e.fornecedor}, previsão ${e.previsaoChegada || "a confirmar"}).` : `Aparelho: ${e.situacao.replace(/_/g, " ")}.`;
    const aprovado = a.parcelex_resultado === "aprovado" || a.neoloc_resultado === "aprovado";
    let para: StatusAtendimento | null = null;
    if (aprovado && e.situacao === "encomendado") para = "aparelho_encomendado";
    if (aprovado && e.situacao === "recebido") para = "aparelho_recebido";
    if (para && para !== a.status && !["venda_concluida", "cancelado"].includes(a.status)) await mudarStatus(supabase, a, para, descricao, campos);
    else { await atualizar(supabase, id, campos); await evento(supabase, id, "aparelho", descricao); }

    // Avisa o vendedor no celular quando o aparelho chega.
    if (e.situacao === "recebido") {
      try {
        const { enviarPush } = await import("@/services/push/push.service");
        await enviarPush([a.vendedor_id as string], "mensagens", { titulo: "Aparelho chegou", corpo: `${(a.aparelho_descricao as string) ?? "Aparelho"} do atendimento nº ${a.numero} está na loja.`, url: `/crediario/atendimentos/${id}`, tag: `ci-chegou-${id}` });
      } catch (err) {
        console.error("Falha ao avisar o vendedor da chegada:", err instanceof Error ? err.message : err);
      }
    }
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível atualizar o aparelho.");
  }
}

// ---------------------------------------------------------------------------
// 9) Entrega: conferência do usado e retirada
// ---------------------------------------------------------------------------

const conferenciaSchema = z.object({
  imei: z.string().trim().max(20),
  confere: z.boolean(),
  divergencia: z.string().trim().max(500).optional(),
});

/** Usado só vira "recebido" na conferência física (IMEI + estado iguais à avaliação). */
export async function conferirUsadoAction(id: string, input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = conferenciaSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Dados inválidos." };
  const c = parsed.data;
  if (!c.confere && !c.divergencia) return { success: false, error: "Descreva a divergência encontrada." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (!a.tem_usado) return { success: false, error: "Este atendimento não tem aparelho usado." };
    const imeiAvaliado = soDigitos((a.usado as { imei?: string } | null)?.imei);
    if (c.confere && imeiAvaliado && soDigitos(c.imei) !== imeiAvaliado) return { success: false, error: "O IMEI não é o mesmo da avaliação. Registre como divergência." };
    const agora = new Date().toISOString();
    if (c.confere) {
      await atualizar(supabase, id, { usado_conferido_em: agora, usado_conferido_por: auth.userId, usado_imei_conferido: soDigitos(c.imei) || null, usado_divergencia: null, usado_recebido_em: agora });
      await evento(supabase, id, "usado", `Aparelho usado conferido e recebido (IMEI ${soDigitos(c.imei) || "não informado"}).`);
    } else {
      await atualizar(supabase, id, { usado_conferido_em: agora, usado_conferido_por: auth.userId, usado_imei_conferido: soDigitos(c.imei) || null, usado_divergencia: c.divergencia, usado_recebido_em: null });
      await evento(supabase, id, "usado", `Divergência no usado: ${c.divergencia}. Precisa de nova avaliação e aprovação do cliente.`);
    }
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível registrar a conferência.");
  }
}

/** Depois de divergência: novo valor do usado, só com a concordância do cliente. */
export async function reavaliarUsadoAction(id: string, input: { novoValor: number; clienteConcordou: boolean }): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const valor = Number(input.novoValor);
  if (!Number.isFinite(valor) || valor < 0) return { success: false, error: "Valor inválido." };
  if (!input.clienteConcordou) return { success: false, error: "A proposta só muda com a concordância do cliente." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    if (!a.usado_divergencia) return { success: false, error: "Não há divergência registrada." };
    const entrada = comporEntrada({ dinheiro: Number(a.entrada_dinheiro ?? 0), usado: valor }, (a.modalidade as "neoloc" | "parcelex" | null) ?? "neoloc");
    await atualizar(supabase, id, { usado_valor: entrada.usado, composicao_entrada: entrada.composicao, usado_divergencia: null, usado_recebido_em: new Date().toISOString() });
    await evento(supabase, id, "usado", `Usado reavaliado de ${brl(Number(a.usado_valor))} para ${brl(entrada.usado)} com concordância do cliente; recebido.`);
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível reavaliar.");
  }
}

export async function entregarAction(id: string, input: { termoAssinado: boolean }): Promise<ActionResult> {
  const auth = await exigirCargo(EQUIPE);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!input.termoAssinado) return { success: false, error: "O cliente precisa assinar o termo de entrega." };
  try {
    const supabase = await createClient();
    const a = await lerAtendimento(supabase, id);
    await mudarStatus(supabase, a, "venda_concluida", "Aparelho entregue ao cliente, termo de entrega assinado.", { entregue_em: new Date().toISOString(), termo_entrega_assinado: true, aparelho_situacao: "entregue" });
    revalidar(id);
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível registrar a entrega.");
  }
}

// ---------------------------------------------------------------------------
// 10) Financeiro (só gestão)
// ---------------------------------------------------------------------------

export async function salvarCustoRealAction(id: string, input: { custo: number; banco?: string; observacao?: string }): Promise<ActionResult> {
  const auth = await exigirCargo(GESTAO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const custo = Number(input.custo);
  if (!Number.isFinite(custo) || custo <= 0) return { success: false, error: "Informe o custo real do aparelho." };
  try {
    const supabase = await createClient();
    await lerAtendimento(supabase, id);
    const { error } = await supabase.from("ci_financeiro").upsert({ atendimento_id: id, custo_real: custo, banco: input.banco?.trim() || null, observacao: input.observacao?.trim() || null, updated_by: auth.userId, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    await evento(supabase, id, "financeiro", "Custo real do aparelho registrado (gestão).");
    revalidar(id);
    revalidatePath("/crediario/financeiro");
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível salvar o custo.");
  }
}

const recebimentoSchema = z.object({
  natureza: z.enum(["entrada_dinheiro", "primeira_parcela", "parcela", "antecipacao", "outro"]),
  valorBruto: dinheiro.refine((v) => v > 0, "Informe o valor."),
  taxa: dinheiro.default(0),
  previstoPara: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  observacao: z.string().trim().max(300).optional(),
});

/** Lança um valor como PREVISTO. Só conta na recuperação depois de "Confirmar recebimento". */
export async function adicionarRecebimentoAction(id: string, input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(GESTAO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = recebimentoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const r = parsed.data;
  if (r.taxa > r.valorBruto) return { success: false, error: "A taxa não pode ser maior que o valor." };
  try {
    const supabase = await createClient();
    await lerAtendimento(supabase, id);
    const { error } = await supabase.from("ci_recebimentos").insert({ atendimento_id: id, natureza: r.natureza, valor_bruto: r.valorBruto, taxa: r.taxa, previsto_para: r.previstoPara || null, observacao: r.observacao || null, criado_por: auth.userId });
    if (error) throw new Error(error.message);
    await evento(supabase, id, "financeiro", `Valor previsto lançado: ${r.natureza.replace(/_/g, " ")} (gestão).`);
    revalidar(id);
    revalidatePath("/crediario/financeiro");
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível lançar o valor.");
  }
}

export async function confirmarRecebimentoAction(recebimentoId: string): Promise<ActionResult> {
  const auth = await exigirCargo(GESTAO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  if (!uuid.safeParse(recebimentoId).success) return { success: false, error: "Lançamento inválido." };
  try {
    const supabase = await createClient();
    // Só confirma o que ainda não foi confirmado (dois cliques não duplicam nada).
    const { data, error } = await supabase.from("ci_recebimentos").update({ confirmado: true, confirmado_em: new Date().toISOString(), confirmado_por: auth.userId }).eq("id", recebimentoId).eq("confirmado", false).select("atendimento_id, natureza");
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return { success: false, error: "Já confirmado ou sem permissão." };
    await evento(supabase, data[0].atendimento_id, "financeiro", `Recebimento confirmado: ${data[0].natureza.replace(/_/g, " ")}.`);
    revalidar(data[0].atendimento_id);
    revalidatePath("/crediario/financeiro");
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível confirmar.");
  }
}

// ---------------------------------------------------------------------------
// 11) Aparelhos e tabela comercial
// ---------------------------------------------------------------------------

const aparelhoSchema = z.object({
  id: uuid.optional(),
  tipo: z.enum(["lacrado", "seminovo", "especial"]),
  modelo: z.string().trim().min(3).max(60),
  armazenamento: z.string().trim().max(20).optional(),
  cor: z.string().trim().max(30).optional(),
  condicao: z.string().trim().max(120).optional(),
  bateria: z.coerce.number().int().min(0).max(100).optional().nullable(),
  disponibilidade: z.enum(["em_estoque", "sob_encomenda", "a_confirmar", "indisponivel"]),
  prazoReposicaoDias: z.coerce.number().int().min(0).max(120).optional().nullable(),
  garantia: z.string().trim().max(80).optional(),
  precoVenda: dinheiro.optional().nullable(),
  observacoes: z.string().trim().max(500).optional(),
  ativo: z.boolean().default(true),
  custoMin: dinheiro.optional().nullable(),
  custoMax: dinheiro.optional().nullable(),
  fornecedor: z.string().trim().max(80).optional(),
  dataCotacao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function salvarAparelhoAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await exigirCargo(GESTAO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  const parsed = aparelhoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const p = parsed.data;
  if (p.tipo === "especial" && !p.condicao) return { success: false, error: "Aparelho especial precisa da condição (ex.: tela trocada)." };
  if (p.custoMin != null && p.custoMax != null && p.custoMax < p.custoMin) return { success: false, error: "Custo máximo menor que o mínimo." };
  try {
    const supabase = await createClient();
    const linha = {
      tipo: p.tipo, modelo: p.modelo, armazenamento: p.armazenamento || null, cor: p.cor || null, condicao: p.condicao || null,
      bateria_saude: p.bateria ?? null, disponibilidade: p.disponibilidade, prazo_reposicao_dias: p.prazoReposicaoDias ?? null,
      garantia: p.garantia || null, preco_venda: p.precoVenda || null, observacoes: p.observacoes || null, ativo: p.ativo, updated_at: new Date().toISOString(),
    };
    let id = p.id;
    if (id) {
      const { data, error } = await supabase.from("ci_aparelhos").update(linha).eq("id", id).select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) return { success: false, error: "Aparelho não encontrado." };
    } else {
      const { data, error } = await supabase.from("ci_aparelhos").insert(linha).select("id").single();
      if (error || !data) throw new Error(error?.message ?? "sem retorno");
      id = data.id;
    }
    // Custo: atualizar não mexe em contratos antigos (o custo real de cada venda fica no financeiro dela).
    const { error: ec } = await supabase.from("ci_aparelhos_custos").upsert({ aparelho_id: id, custo_min: p.custoMin ?? null, custo_max: p.custoMax ?? p.custoMin ?? null, fornecedor: p.fornecedor || null, data_cotacao: p.dataCotacao || null, updated_by: auth.userId, updated_at: new Date().toISOString() });
    if (ec) throw new Error(`Aparelho salvo, mas o custo não: ${ec.message}`);
    revalidatePath("/crediario/aparelhos");
    return { success: true, data: { id: id! } };
  } catch (err) {
    return falha(err, "Não foi possível salvar o aparelho.");
  }
}

const condicaoSchema = z.object({
  id: uuid.optional(),
  modelo: z.string().trim().min(3).max(60),
  modalidade: z.enum(["neoloc", "parcelex"]).default("neoloc"),
  entrada: dinheiro,
  parcelas: z.coerce.number().int().min(1).max(48),
  valorParcela: dinheiro.refine((v) => v > 0, "Informe o valor da parcela."),
  ativo: z.boolean().default(true),
  observacao: z.string().trim().max(200).optional(),
});

/** Só o admin altera a tabela comercial; toda mudança fica no histórico (auditoria). */
export async function salvarCondicaoAction(input: unknown): Promise<ActionResult> {
  const auth = await exigirCargo(["admin"]);
  if (!auth.permitido) return { success: false, error: "Só o administrador altera a tabela comercial." };
  const parsed = condicaoSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const c = parsed.data;
  try {
    const supabase = await createClient();
    const linha = { modelo: c.modelo, modalidade: c.modalidade, entrada: c.entrada, parcelas: c.parcelas, valor_parcela: c.valorParcela, ativo: c.ativo, observacao: c.observacao || null, updated_at: new Date().toISOString(), vigente_desde: new Date().toISOString() };
    const { error } = c.id ? await supabase.from("ci_condicoes").update(linha).eq("id", c.id) : await supabase.from("ci_condicoes").insert(linha);
    if (error) throw new Error(error.code === "23505" ? "Já existe condição ativa para este modelo nesta modalidade." : error.message);
    revalidatePath("/crediario/aparelhos");
    if (c.modalidade === "neoloc") revalidateTag("tabela-plano-mensal", { expire: 0 }); // o site lê a mesma tabela
    return { success: true, data: undefined };
  } catch (err) {
    return falha(err, "Não foi possível salvar a condição.");
  }
}
