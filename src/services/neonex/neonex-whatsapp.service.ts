import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveAIProvider } from "@/services/ia/providers/ia-provider-resolver";
import { enviarMensagemProstec } from "@/services/prostec/whatsapp/prostec-whatsapp.provider";
import {
  DADOS_VAZIOS,
  identificarAnuncio,
  lerDisponibilidade,
  mesclarDados,
  montarPromptSistemaNeonex,
  montarPromptUsuarioNeonex,
  pediuParaParar,
  proximosHorariosLivres,
  resumoParaQuadro,
  rotuloHorario,
  validarDecisaoNeonex,
  type AnuncioNeonexId,
  type DadosLeadNeonex,
} from "@/config/neonex-anuncios";

/**
 * NEONEX — atendimento automático de quem chega pelos anúncios (Fase 291).
 * Roda no WhatsApp ligado à instância do Prostec. Só entra quando:
 *   1. `neonex_atendimento.ativo` está ligado (nasce desligado), e
 *   2. a pessoa escreveu primeiro (não existe disparo daqui).
 * Conversas de prospecção da Iara (canal "prostec") seguem com a Iara.
 * Quando a equipe responde pelo celular, a conversa vira "human" e a IA para.
 */

const ESPERA_RAJADA_MS = 4_000; // junta mensagens mandadas em sequência numa resposta só
const LIMITE_RESPOSTAS_POR_HORA = 20;

interface ConfigAtendimento {
  ativo: boolean;
  modo: "teste" | "real";
  nome_responsavel: string;
  horarios_call: unknown;
  duracao_call_min: number;
}

async function lerConfig(admin: ReturnType<typeof createAdminClient>): Promise<ConfigAtendimento | null> {
  const { data } = await admin.from("neonex_atendimento").select("ativo, modo, nome_responsavel, horarios_call, duracao_call_min").limit(1).maybeSingle();
  return (data as ConfigAtendimento | null) ?? null;
}

/** Chamado pelo fluxo do Prostec quando chega mensagem de um número sem conversa. */
export async function atendimentoNeonexLigado(): Promise<boolean> {
  const admin = createAdminClient();
  const config = await lerConfig(admin);
  return config?.ativo === true;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function registrar(admin: ReturnType<typeof createAdminClient>, conversaId: string, remetente: "lead" | "bot" | "vendedor", conteudo: string, ia: boolean) {
  const { data } = await admin
    .from("prostec_mensagens")
    .insert({ conversa_id: conversaId, remetente, conteudo, ia_gerada: ia })
    .select("id, enviada_em")
    .single();
  await admin.from("prostec_conversas").update({ ultima_mensagem_em: new Date().toISOString() }).eq("id", conversaId);
  return data as { id: string; enviada_em: string } | null;
}

async function enviar(admin: ReturnType<typeof createAdminClient>, config: ConfigAtendimento, conversaId: string, telefone: string, texto: string) {
  if (config.modo !== "real") {
    await registrar(admin, conversaId, "bot", `[MODO TESTE — não enviado de verdade] ${texto}`, true);
    return;
  }
  const envio = await enviarMensagemProstec(telefone, texto);
  if (envio.enviado) await registrar(admin, conversaId, "bot", texto, true);
  else await admin.from("prostec_conversas").update({ exige_atencao: true, motivo_atencao: `Resposta da IA da Neonex não saiu: ${envio.motivo ?? "erro no envio"}` }).eq("id", conversaId);
}

/** Cria (ou acha) a conversa de anúncio para esse telefone. */
async function abrirConversa(admin: ReturnType<typeof createAdminClient>, telefone: string, nomeContato: string | null, textoInicial: string) {
  const anuncio = identificarAnuncio(textoInicial);
  const { data, error } = await admin
    .from("prostec_conversas")
    .upsert(
      {
        telefone, propriedade: "ai", status: "aberta", canal: "neonex_anuncio", neonex_anuncio: anuncio,
        neonex_dados: { ...DADOS_VAZIOS, nome: nomeContato?.trim() || null },
      },
      { onConflict: "telefone", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data.id as string;
  const { data: existente } = await admin.from("prostec_conversas").select("id").eq("telefone", telefone).maybeSingle();
  return (existente?.id as string | undefined) ?? null;
}

async function lojaId(admin: ReturnType<typeof createAdminClient>): Promise<string | null> {
  const { data } = await admin.from("lojas").select("id").order("created_at").limit(1).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** Cria ou atualiza o card da pessoa no quadro da Neonex. */
async function salvarNoQuadro(
  admin: ReturnType<typeof createAdminClient>,
  conversa: { id: string; telefone: string; neonex_cliente_id: string | null },
  anuncio: AnuncioNeonexId | null,
  dados: DadosLeadNeonex,
  callEm: string | null,
): Promise<string | null> {
  const campos = {
    nome: dados.nome ?? `WhatsApp ${conversa.telefone.slice(-4)}`,
    empresa: dados.empresa, telefone: conversa.telefone, cidade: dados.cidade, origem: "Anúncio",
    ramo: dados.ramo, maior_dor: dados.maior_dor, como_faz_hoje: dados.como_faz_hoje, solucao_desejada: dados.solucao_desejada,
    anotacoes: resumoParaQuadro(anuncio, dados), anuncio,
  };

  if (conversa.neonex_cliente_id) {
    const patch: Record<string, unknown> = Object.fromEntries(Object.entries(campos).filter(([, v]) => v != null));
    if (callEm) Object.assign(patch, { data_call: callEm, etapa: "call_marcada" });
    await admin.from("neonex_clientes").update(patch).eq("id", conversa.neonex_cliente_id);
    if (callEm) {
      await admin.from("neonex_historico").insert({
        loja_id: await lojaId(admin), cliente_id: conversa.neonex_cliente_id, tipo: "etapa",
        descricao: `Call marcada pelo WhatsApp: ${rotuloHorario(callEm)}`,
      });
    }
    return conversa.neonex_cliente_id;
  }

  const loja = await lojaId(admin);
  if (!loja) return null;
  const { data } = await admin
    .from("neonex_clientes")
    .insert({ ...campos, loja_id: loja, conversa_id: conversa.id, etapa: callEm ? "call_marcada" : "novo", data_call: callEm })
    .select("id")
    .single();
  if (!data) return null;
  await admin.from("neonex_historico").insert({
    loja_id: loja, cliente_id: data.id, tipo: "criado",
    descricao: callEm ? `Chegou pelo anúncio e marcou call: ${rotuloHorario(callEm)}` : "Chegou pelo anúncio (WhatsApp)",
  });
  await admin.from("prostec_conversas").update({ neonex_cliente_id: data.id }).eq("id", conversa.id);
  return data.id as string;
}

async function horariosOcupados(admin: ReturnType<typeof createAdminClient>): Promise<string[]> {
  const agora = new Date().toISOString();
  const { data } = await admin
    .from("neonex_clientes")
    .select("data_call, data_call_nhew")
    .or(`data_call.gte.${agora},data_call_nhew.gte.${agora}`)
    .neq("etapa", "perdido")
    .limit(200);
  const linhas = (data ?? []) as { data_call: string | null; data_call_nhew: string | null }[];
  return linhas.flatMap((c) => [c.data_call, c.data_call_nhew]).filter((d): d is string => !!d);
}

/**
 * Entrada única: mensagem que chegou no WhatsApp da Neonex.
 * `conversaId` vem preenchido quando a conversa já existe (canal neonex_anuncio).
 */
export async function processarMensagemNeonex(entrada: {
  telefone: string;
  texto: string;
  tipo: string;
  nomeContato: string | null;
  conversaId: string | null;
}): Promise<void> {
  const admin = createAdminClient();
  const config = await lerConfig(admin);
  if (!config?.ativo) return;

  const ehTexto = entrada.tipo === "texto" && !!entrada.texto.trim();
  const conteudo = ehTexto ? entrada.texto.trim() : `[${entrada.tipo || "mídia"}]`;

  const conversaId = entrada.conversaId ?? (ehTexto ? await abrirConversa(admin, entrada.telefone, entrada.nomeContato, entrada.texto) : null);
  if (!conversaId) return; // mídia de número desconhecido: sem texto não dá pra saber o anúncio, espera a pessoa escrever

  const recebida = await registrar(admin, conversaId, "lead", conteudo, false);
  const { data: c0 } = await admin.from("prostec_conversas").select("nao_lidas").eq("id", conversaId).maybeSingle();
  await admin.from("prostec_conversas").update({ nao_lidas: (c0?.nao_lidas ?? 0) + 1 }).eq("id", conversaId);

  // Junta rajada: se outra mensagem da pessoa chegar nesse meio tempo, quem responde é ela.
  await sleep(ESPERA_RAJADA_MS);
  if (recebida) {
    const { count: maisNovas } = await admin
      .from("prostec_mensagens").select("*", { count: "exact", head: true })
      .eq("conversa_id", conversaId).eq("remetente", "lead").gt("enviada_em", recebida.enviada_em);
    if ((maisNovas ?? 0) > 0) return;
  }

  const { data: conversa } = await admin
    .from("prostec_conversas")
    .select("id, telefone, propriedade, nao_contatar, neonex_anuncio, neonex_dados, neonex_cliente_id")
    .eq("id", conversaId)
    .maybeSingle();
  if (!conversa || conversa.nao_contatar || conversa.propriedade !== "ai") return;

  if (!ehTexto) {
    await enviar(admin, config, conversa.id, conversa.telefone, "Por aqui eu só consigo ler mensagem escrita 🙏 Consegue me mandar em texto?");
    return;
  }

  if (pediuParaParar(entrada.texto)) {
    await admin.from("prostec_conversas").update({ nao_contatar: true, propriedade: "paused" }).eq("id", conversa.id);
    await admin.from("prostec_opt_out").upsert({ telefone: conversa.telefone, motivo: "Pediu pra não receber mais mensagens (Neonex)", origem: "cliente_solicitou" }, { onConflict: "telefone" });
    await enviar(admin, config, conversa.id, conversa.telefone, "Tudo bem, não te mando mais mensagem. Obrigado!");
    return;
  }

  const umaHoraAtras = new Date(Date.now() - 3_600_000).toISOString();
  const { count: respostasHora } = await admin
    .from("prostec_mensagens").select("*", { count: "exact", head: true })
    .eq("conversa_id", conversa.id).eq("remetente", "bot").gte("enviada_em", umaHoraAtras);
  if ((respostasHora ?? 0) >= LIMITE_RESPOSTAS_POR_HORA) {
    await admin.from("prostec_conversas").update({ propriedade: "paused", exige_atencao: true, motivo_atencao: "Muitas respostas em uma hora — IA da Neonex pausada nessa conversa" }).eq("id", conversa.id);
    return;
  }

  const { data: cliente } = conversa.neonex_cliente_id
    ? await admin.from("neonex_clientes").select("data_call").eq("id", conversa.neonex_cliente_id).maybeSingle()
    : { data: null };
  const callMarcada = (cliente?.data_call as string | null) ?? null;
  const callFutura = callMarcada && new Date(callMarcada).getTime() > Date.now() ? callMarcada : null;

  const disp = lerDisponibilidade(config.horarios_call, config.duracao_call_min);
  const horariosLivres = !callFutura && disp ? proximosHorariosLivres(new Date(), disp, await horariosOcupados(admin)) : [];

  const { data: historico } = await admin
    .from("prostec_mensagens").select("remetente, conteudo")
    .eq("conversa_id", conversa.id).order("enviada_em", { ascending: false }).limit(16);
  const anteriores = (historico ?? []).reverse();
  // A mensagem nova vai à parte no prompt; tira a última do histórico se for ela.
  if (anteriores.length && anteriores[anteriores.length - 1].remetente === "lead") anteriores.pop();

  const dadosAntes = mesclarDados(conversa.neonex_dados as Partial<DadosLeadNeonex> | null, DADOS_VAZIOS);
  const anuncioAtual = (conversa.neonex_anuncio as AnuncioNeonexId | null) ?? identificarAnuncio(entrada.texto);

  let decisao: ReturnType<typeof validarDecisaoNeonex> = null;
  let custo: { modelo: string; entrada?: number; saida?: number } | null = null;
  try {
    const { provider, config: cfgIA } = await getActiveAIProvider();
    const resultado = await provider.completar({
      sistema: montarPromptSistemaNeonex({ nomeResponsavel: config.nome_responsavel || "Nhew" }),
      prompt: montarPromptUsuarioNeonex({
        anuncio: anuncioAtual, dados: dadosAntes, callMarcada: callFutura, horariosLivres,
        historico: anteriores, mensagemNova: entrada.texto,
      }),
      formatoJson: true,
      temperatura: 0.5,
      maxTokens: 600,
    });
    decisao = validarDecisaoNeonex(resultado.texto, { horariosOferecidos: horariosLivres, mensagemCliente: entrada.texto, anuncioAtual });
    custo = { modelo: cfgIA.modelo, entrada: resultado.tokensEntrada, saida: resultado.tokensSaida };
  } catch {
    decisao = null;
  }

  if (!decisao) {
    await admin.from("prostec_conversas").update({ exige_atencao: true, motivo_atencao: "IA da Neonex não conseguiu responder essa mensagem — responder pelo celular" }).eq("id", conversa.id);
    return;
  }

  const dados = mesclarDados(dadosAntes, decisao.dados);

  await admin.from("prostec_ia_decisoes").insert({
    conversa_id: conversa.id, mensagem_recebida: entrada.texto, intent: `neonex:${decisao.anuncio ?? "?"}`,
    decisao: decisao.horario_escolhido ? `marcou call ${decisao.horario_escolhido}` : "responder", acao: "responder",
    tokens_entrada: custo?.entrada ?? null, tokens_saida: custo?.saida ?? null,
  });

  // Quadro da Neonex: o card nasce quando já dá pra saber algo da pessoa, e a call entra quando ela escolhe.
  const temAlgo = !!(decisao.horario_escolhido || dados.ramo || dados.empresa || dados.maior_dor || dados.preferencia_horario);
  let clienteId = conversa.neonex_cliente_id as string | null;
  if (temAlgo || clienteId) {
    clienteId = await salvarNoQuadro(admin, { id: conversa.id, telefone: conversa.telefone, neonex_cliente_id: clienteId }, decisao.anuncio, dados, decisao.horario_escolhido);
  }

  const precisaConfirmarHorario = !decisao.horario_escolhido && !!dados.preferencia_horario && horariosLivres.length === 0 && !callFutura;
  await admin.from("prostec_conversas").update({
    neonex_anuncio: decisao.anuncio, neonex_dados: dados, neonex_cliente_id: clienteId,
    exige_atencao: decisao.precisa_humano || precisaConfirmarHorario,
    motivo_atencao: decisao.precisa_humano
      ? decisao.motivo_humano
      : precisaConfirmarHorario ? `Confirmar o horário da call: a pessoa prefere ${dados.preferencia_horario}` : null,
    propriedade: decisao.precisa_humano ? "paused" : "ai",
    ultima_intencao: decisao.anuncio, proxima_acao: decisao.horario_escolhido ? "call marcada" : null,
  }).eq("id", conversa.id);

  await enviar(admin, config, conversa.id, conversa.telefone, decisao.resposta);
}
