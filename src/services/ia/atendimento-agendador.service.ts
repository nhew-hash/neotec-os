import { textoHorarioParaIA } from "@/services/ia/feriados";
import { NOME_ASSINATURA_IA } from "@/services/whatsapp/assinatura";
import { createAdminClient } from "@/lib/supabase/admin";
import { paraFormatoInternacionalBR } from "@/utils/telefone";
import { enviarMensagemIA } from "@/services/whatsapp/whatsapp.service";
import { aplicarSinaisScore } from "@/services/crm-pipeline/crm-score.service";
import { gerarRespostaAtendimento, type RespostaIAAtendimento } from "./ia-atendimento.service";
import { CONFIG_REGUA_PADRAO, decidirAcaoRegua, ehMensagemAutomatica, precisaPerguntarQuemContinua, type ControleIA, type MensagemRegua } from "./atendimento-regua";
import { destinatariosAviso, destinatariosResumo, montarAvisoFalhaIA, montarAvisoVisita, montarResumoEquipe, montarTextoAviso, PREFIXO_FALHA_IA, type NumerosAviso } from "./atendimento-aviso-equipe";
import { lerMidiasDoCliente, type MensagemComMidia } from "./atendimento-midia.service";
import { carregarEstoqueResumido, carregarTabelaLocacao, carregarTaxasCartao, formatarEstoqueParaPrompt, montarTranscricao } from "./atendimento-contexto.service";

/**
 * Roda a cada minuto (pg_cron → /api/cron/ia-atendimento). Olha as conversas
 * abertas, aplica a régua (responde em 1 min, 24h; follow-up 2h e pergunta
 * de encerrar em 1 dia, só de dia; máximo 3 dias) e responde quem precisa.
 * Quando a equipe entra numa conversa da IA, pergunta no WhatsApp da equipe
 * quem continua (resposta "1 final" / "2 final", ver atendimento-decisao-equipe).
 *
 * Modo teste (configuracoes_ia.atendimento_modo_teste): gera a resposta e
 * grava em whatsapp_ia_simulacoes, sem mandar nada pro cliente.
 */

const MAX_ACOES_POR_RODADA = 3;
const MENSAGENS_NA_TRANSCRICAO = 40;
const TRAVA_MINUTOS = 3;

type Admin = ReturnType<typeof createAdminClient>;

interface ConversaLinha {
  id: string;
  telefone: string;
  jid_envio: string | null;
  status: string;
  ia_pausada: boolean;
  nao_contatar: boolean | null;
  card_id: string | null;
  cliente_id: string | null;
  ia_controle: ControleIA | null;
  ia_processando_ate: string | null;
  cliente: { nome: string | null } | null;
}

export interface ResultadoRodada {
  ativo: boolean;
  modoTeste: boolean;
  avaliadas: number;
  acoes: { conversaId: string; tipo: string; resultado: string }[];
}

function agoraBrasiliaTexto(agora: Date): string {
  return agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function soDigitos(t: string | null | undefined): string {
  return (t ?? "").replace(/\D/g, "");
}

export async function rodarAtendimentoIA(agora = new Date()): Promise<ResultadoRodada> {
  const supabase = createAdminClient();
  const { data: config } = await supabase.from("configuracoes_ia").select("*").maybeSingle();
  const modoTeste = (config as { atendimento_modo_teste?: boolean } | null)?.atendimento_modo_teste !== false;
  const resultado: ResultadoRodada = { ativo: false, modoTeste, avaliadas: 0, acoes: [] };

  if (!config?.ativo || !config?.atendimento_automatico_ativo) return resultado;
  resultado.ativo = true;

  const numerosAviso: NumerosAviso = {
    dono: config.numero_vendedor_perguntas,
    equipeHorario: (config as { numero_aviso_equipe_horario?: string | null }).numero_aviso_equipe_horario,
    resumoEquipe: (config as { numero_resumo_equipe?: string | null }).numero_resumo_equipe,
  };
  // Números da equipe nunca são tratados como cliente (senão a IA responderia a Julya).
  const numerosInternos = new Set([soDigitos(numerosAviso.dono), soDigitos(numerosAviso.equipeHorario), soDigitos(numerosAviso.resumoEquipe)].filter((n) => n.length >= 8));

  const limite = new Date(agora.getTime() - (CONFIG_REGUA_PADRAO.janelaDias + 1) * 24 * 3600_000).toISOString();
  const { data: conversas } = await supabase
    .from("whatsapp_conversas")
    .select("id, telefone, jid_envio, status, ia_pausada, nao_contatar, card_id, cliente_id, ia_controle, ia_processando_ate, cliente:clientes(nome)")
    .eq("status", "aberta")
    .eq("ia_pausada", false)
    .gte("ultima_mensagem_em", limite)
    .order("ultima_mensagem_em", { ascending: true })
    .limit(300);

  const candidatas = ((conversas ?? []) as unknown as ConversaLinha[]).filter((c) => {
    const tel = soDigitos(c.telefone);
    if (c.nao_contatar) return false;
    if (Array.from(numerosInternos).some((n) => tel.endsWith(n.slice(-8)))) return false;
    if (c.ia_processando_ate && new Date(c.ia_processando_ate) > agora) return false;
    return true;
  });
  if (candidatas.length === 0) return resultado;

  const { data: mensagens } = await supabase
    .from("whatsapp_mensagens")
    .select("id, conversa_id, direcao, tipo, conteudo, criado_em, enviado_por_ia, ia_tipo")
    .in("conversa_id", candidatas.map((c) => c.id))
    .gte("criado_em", limite)
    .order("criado_em", { ascending: true })
    .limit(10000);

  const porConversa = new Map<string, MensagemRegua[]>();
  for (const m of (mensagens ?? []) as (MensagemRegua & { conversa_id: string })[]) {
    const lista = porConversa.get(m.conversa_id) ?? [];
    lista.push(m);
    porConversa.set(m.conversa_id, lista);
  }

  const fila: { conversa: ConversaLinha; decisao: Extract<ReturnType<typeof decidirAcaoRegua>, { chave: string }>; ultimaMensagemId: string }[] = [];
  for (const conversa of candidatas) {
    resultado.avaliadas++;
    const lista = porConversa.get(conversa.id) ?? [];
    if (!modoTeste) {
      const marco = precisaPerguntarQuemContinua(conversa, lista, agora);
      if (marco) {
        try {
          const enviou = await perguntarQuemContinua(supabase, conversa, marco, agora, numerosAviso, lista);
          resultado.acoes.push({ conversaId: conversa.id, tipo: "perguntar_equipe", resultado: enviou ? "resumo enviado" : "sem resumo (fora do horário ou já mandado)" });
        } catch (err) {
          console.error("Falha ao perguntar pra equipe quem continua", conversa.id, err);
        }
      }
    }
    const decisao = decidirAcaoRegua(conversa, lista, agora);
    if (decisao.acao === "nada") continue;
    fila.push({ conversa, decisao, ultimaMensagemId: lista[lista.length - 1].id });
  }

  // Quem está esperando resposta vem antes de follow-up.
  const prioridade = { responder: 0, followup: 1, encerrar: 2 } as const;
  fila.sort((a, b) => prioridade[a.decisao.acao] - prioridade[b.decisao.acao]);

  let estoqueTexto: string | null = null;
  let avisouFalha = false;
  for (const item of fila.slice(0, MAX_ACOES_POR_RODADA)) {
    if (estoqueTexto === null) {
      const [estoque, taxas, locacao] = await Promise.all([
        carregarEstoqueResumido(),
        carregarTaxasCartao(),
        carregarTabelaLocacao().catch(() => ""), // sem a tabela, a IA só não cita valor de locação
      ]);
      estoqueTexto = formatarEstoqueParaPrompt(estoque, taxas) + (locacao ? `\n\n${locacao}` : "");
    }
    try {
      const r = await processarConversa(supabase, item.conversa, item.decisao.acao, item.decisao.chave, item.ultimaMensagemId, estoqueTexto, modoTeste, agora, null, numerosAviso);
      resultado.acoes.push({ conversaId: item.conversa.id, tipo: item.decisao.acao, resultado: r });
    } catch (err) {
      console.error("Falha no atendimento IA da conversa", item.conversa.id, err);
      resultado.acoes.push({ conversaId: item.conversa.id, tipo: item.decisao.acao, resultado: `erro: ${err instanceof Error ? err.message : String(err)}` });
      await supabase.from("whatsapp_conversas").update({ ia_processando_ate: null }).eq("id", item.conversa.id);
      if (!modoTeste && !avisouFalha) {
        avisouFalha = true;
        await avisarFalhaDaIA(supabase, numerosAviso, err, agora).catch((e) => console.error("Falha ao avisar o Nhew que a IA caiu", e));
      }
    }
  }

  return resultado;
}

async function processarConversa(
  supabase: Admin,
  conversa: ConversaLinha,
  tipo: "responder" | "followup" | "encerrar",
  chave: string,
  ultimaMensagemId: string,
  estoqueTexto: string,
  modoTeste: boolean,
  agora: Date,
  informacoesLoja: string | null,
  numerosAviso: NumerosAviso
): Promise<string> {
  // Trava: duas rodadas seguidas (ou duas abas) não pegam a mesma conversa.
  const travaAte = new Date(agora.getTime() + TRAVA_MINUTOS * 60_000).toISOString();
  const { data: travada } = await supabase
    .from("whatsapp_conversas")
    .update({ ia_processando_ate: travaAte })
    .eq("id", conversa.id)
    .or(`ia_processando_ate.is.null,ia_processando_ate.lt.${agora.toISOString()}`)
    .select("id")
    .maybeSingle();
  if (!travada) return "ocupada";

  const { data: ultimas } = await supabase
    .from("whatsapp_mensagens")
    .select("id, direcao, tipo, conteudo, criado_em, enviado_por_ia, enviado_por, url_midia, transcricao_midia")
    .eq("conversa_id", conversa.id)
    .order("criado_em", { ascending: false })
    .limit(MENSAGENS_NA_TRANSCRICAO);
  const historico = ((ultimas ?? []) as MensagemComMidia[]).reverse();
  await lerMidiasDoCliente(historico);

  const resposta = await gerarRespostaAtendimento({
    tipo,
    transcricao: montarTranscricao(historico, (m) => ehMensagemAutomatica(m)),
    estoque: estoqueTexto,
    agoraBrasilia: agoraBrasiliaTexto(agora),
    horarioLoja: textoHorarioParaIA(agora),
    informacoesLoja,
    nomeCliente: conversa.cliente?.nome ?? null,
  });

  // Enquanto a IA pensava, a Julya respondeu ou o cliente mandou mais coisa?
  // Então não manda — a próxima rodada reavalia com a conversa nova.
  const { data: maisRecente } = await supabase
    .from("whatsapp_mensagens")
    .select("id")
    .eq("conversa_id", conversa.id)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (maisRecente && maisRecente.id !== ultimaMensagemId) {
    await supabase.from("whatsapp_conversas").update({ ia_processando_ate: null }).eq("id", conversa.id);
    return "conversa mudou, reavalia na próxima rodada";
  }

  let desfecho: string;
  if (modoTeste || resposta.decisao === "nao_enviar") {
    await supabase.from("whatsapp_ia_simulacoes").insert({
      conversa_id: conversa.id,
      tipo,
      decisao: resposta.decisao,
      mensagem: resposta.mensagem,
      motivo: resposta.motivoNaoEnviar ?? resposta.motivoEquipe,
      chamar_equipe: resposta.chamarEquipe,
      enviada: false,
    });
    desfecho = resposta.decisao === "nao_enviar" ? `não enviou: ${resposta.motivoNaoEnviar ?? "sem motivo"}` : "simulada (modo teste)";
  } else {
    await enviarMensagemIA({ conversaId: conversa.id, telefone: conversa.telefone, texto: resposta.mensagem!, jidEnvio: conversa.jid_envio, iaTipo: tipo, assinatura: NOME_ASSINATURA_IA });
    await supabase.from("whatsapp_ia_simulacoes").insert({
      conversa_id: conversa.id, tipo, decisao: "enviar", mensagem: resposta.mensagem, motivo: resposta.motivoEquipe, chamar_equipe: resposta.chamarEquipe, enviada: true,
    });
    desfecho = "enviada";
  }

  // Marca a etapa como resolvida quando não houve envio real (pulada, ou
  // modo teste) — senão a régua pediria a mesma resposta a cada minuto.
  const pulados = new Set(conversa.ia_controle?.pulados ?? []);
  if (modoTeste || resposta.decisao === "nao_enviar") pulados.add(chave);
  await supabase
    .from("whatsapp_conversas")
    .update({ ia_processando_ate: null, ia_controle: { ...(conversa.ia_controle ?? {}), pulados: Array.from(pulados).slice(-50) } })
    .eq("id", conversa.id);

  if (!modoTeste && resposta.clientePediuParar) {
    // Regra do dono (02/01/2027): pediu pra parar, não recebe mais follow-up nem mensagem da IA.
    await supabase.from("whatsapp_conversas").update({ nao_contatar: true, nao_contatar_em: agora.toISOString() }).eq("id", conversa.id);
  }

  if (!modoTeste) {
    await atualizarCrm(supabase, conversa, resposta);
    const ctl: ControleIA = { ...(conversa.ia_controle ?? {}), pulados: Array.from(pulados).slice(-50) };
    let mudouCtl = false;
    // Aviso já mandado há menos de 2h e ainda sem resposta da equipe: não manda outro igual.
    const avisoRecente = !!ctl.pergunta_pendente_em && agora.getTime() - new Date(ctl.pergunta_pendente_em).getTime() < 2 * 3600_000;
    if (resposta.chamarEquipe && !avisoRecente) {
      const ok = await avisarEquipePorWhatsapp(supabase, conversa, resposta, desfecho === "enviada", agora, numerosAviso).catch((err) => {
        console.error("Falha ao avisar a equipe pelo WhatsApp", conversa.id, err);
        return false;
      });
      if (ok) { ctl.pergunta_pendente_em = agora.toISOString(); ctl.pergunta_motivo = resposta.motivoEquipe; mudouCtl = true; }
    }
    if (desfecho === "enviada" && resposta.visitaMarcada && ctl.visita_avisada !== resposta.visitaMarcada) {
      const texto = montarAvisoVisita({ nomeCliente: conversa.cliente?.nome ?? null, telefoneCliente: conversa.telefone, visita: resposta.visitaMarcada, resumo: resposta.resumo, conversaId: conversa.id });
      const ok = await mandarPraEquipe(supabase, destinatariosAviso(agora, numerosAviso), texto).catch((err) => {
        console.error("Falha ao avisar a visita marcada", conversa.id, err);
        return false;
      });
      if (ok) { ctl.visita_avisada = resposta.visitaMarcada; mudouCtl = true; }
    }
    if (mudouCtl) await supabase.from("whatsapp_conversas").update({ ia_controle: ctl }).eq("id", conversa.id);
  }
  return desfecho;
}

/** Manda o aviso pro WhatsApp da Julya (no horário da loja) e do Nhew (sempre). */
async function avisarEquipePorWhatsapp(
  supabase: Admin,
  conversa: ConversaLinha,
  resposta: RespostaIAAtendimento,
  respondeuCliente: boolean,
  agora: Date,
  numerosAviso: NumerosAviso
): Promise<boolean> {
  const texto = montarTextoAviso({
    nomeCliente: conversa.cliente?.nome ?? null,
    telefoneCliente: conversa.telefone,
    motivo: resposta.motivoEquipe,
    mensagemDaIA: respondeuCliente ? resposta.mensagem : null,
    conversaId: conversa.id,
  });
  return mandarPraEquipe(supabase, destinatariosAviso(agora, numerosAviso), texto);
}

/**
 * A equipe entrou numa conversa que a IA atendia (regra do dono, 02/01/2027):
 * manda um resumo de uma linha pra Julya e pro Nhew, só no horário da loja,
 * no máximo 1 vez a cada 12h por conversa. A IA fica quieta 30 min (régua).
 */
async function perguntarQuemContinua(supabase: Admin, conversa: ConversaLinha, marco: string, agora: Date, numerosAviso: NumerosAviso, lista: MensagemRegua[]): Promise<boolean> {
  const anterior = conversa.ia_controle?.resumo_equipe_em ? new Date(conversa.ia_controle.resumo_equipe_em).getTime() : 0;
  const mandar = agora.getTime() - anterior >= 12 * 3600_000 ? destinatariosResumo(agora, numerosAviso) : [];
  // Marca antes de mandar: se o envio falhar, não fica mandando todo minuto.
  const ctl: ControleIA = { ...(conversa.ia_controle ?? {}), pergunta_equipe_apos: marco, ...(mandar.length ? { resumo_equipe_em: agora.toISOString() } : {}) };
  await supabase.from("whatsapp_conversas").update({ ia_controle: ctl }).eq("id", conversa.id);
  conversa.ia_controle = ctl;
  if (!mandar.length) return false;
  let resumo: string | null = null;
  if (conversa.card_id) {
    const { data: card } = await supabase.from("crm_cards").select("resumo_ia").eq("id", conversa.card_id).maybeSingle();
    resumo = (card as { resumo_ia?: string | null } | null)?.resumo_ia ?? null;
  }
  if (!resumo) {
    const ultima = [...lista].reverse().find((m) => m.direcao === "entrada" && (m.conteudo ?? "").trim());
    resumo = ultima ? `perguntou "${(ultima.conteudo ?? "").trim().slice(0, 120)}"` : null;
  }
  const texto = montarResumoEquipe({ nomeCliente: conversa.cliente?.nome ?? null, telefoneCliente: conversa.telefone, resumo, conversaId: conversa.id });
  return mandarPraEquipe(supabase, mandar, texto);
}

/**
 * A IA falhou ao responder (ex: acabou o crédito da OpenAI, como em 29/12):
 * avisa o Nhew no WhatsApp na primeira falha, no máximo 1 vez a cada 3h.
 */
async function avisarFalhaDaIA(supabase: Admin, numerosAviso: NumerosAviso, err: unknown, agora: Date): Promise<void> {
  const dono = soDigitos(numerosAviso.dono);
  if (dono.length < 10) return;
  const desde = new Date(agora.getTime() - 3 * 3600_000).toISOString();
  const { data: recente } = await supabase
    .from("whatsapp_mensagens")
    .select("id")
    .eq("enviado_por_ia", true)
    .like("conteudo", `${PREFIXO_FALHA_IA}%`)
    .gte("criado_em", desde)
    .limit(1)
    .maybeSingle();
  if (recente) return;
  await mandarPraEquipe(supabase, [dono], montarAvisoFalhaIA(err));
}

/** Envia o texto pra cada número da equipe, na conversa daquele número (cria se não existir). */
export async function mandarPraEquipe(supabase: Admin, destinos: string[], texto: string): Promise<boolean> {
  if (destinos.length === 0) return false;
  for (const local of destinos) {
    const numero = paraFormatoInternacionalBR(local);
    const { data: existente } = await supabase
      .from("whatsapp_conversas")
      .select("id, jid_envio")
      .in("telefone", [numero, local])
      .order("ultima_mensagem_em", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    let alvo = existente as { id: string; jid_envio: string | null } | null;
    if (!alvo) {
      const { data: nova, error } = await supabase.from("whatsapp_conversas").insert({ telefone: numero, status: "aberta" }).select("id, jid_envio").single();
      if (error || !nova) throw new Error(`Não foi possível criar a conversa do aviso: ${error?.message}`);
      alvo = nova as { id: string; jid_envio: string | null };
    }
    await enviarMensagemIA({ conversaId: alvo.id, telefone: numero, texto, jidEnvio: alvo.jid_envio });
  }
  return true;
}

async function atualizarCrm(supabase: Admin, conversa: ConversaLinha, resposta: RespostaIAAtendimento): Promise<void> {
  if (resposta.chamarEquipe && conversa.card_id) {
    const quando = new Date(Date.now() + 15 * 60_000).toISOString();
    await supabase.from("crm_followups").insert({ card_id: conversa.card_id, data_agendada: quando, motivo: `🤖 IA pediu ajuda: ${resposta.motivoEquipe ?? "ver conversa"}` });
  }
  if (conversa.cliente_id) {
    await supabase.from("clientes").update({ temperatura: resposta.temperatura }).eq("id", conversa.cliente_id);
  }
  if (conversa.card_id) {
    if (resposta.sinaisDetectados.length > 0) await aplicarSinaisScore(conversa.card_id, resposta.sinaisDetectados);
    await supabase.from("crm_cards").update({ objecao: resposta.objecao, resumo_ia: resposta.resumo, proxima_acao: resposta.proximaAcao }).eq("id", conversa.card_id);
  }
}
