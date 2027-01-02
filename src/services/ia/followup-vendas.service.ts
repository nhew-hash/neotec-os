import { NOME_ASSINATURA_IA } from "@/services/whatsapp/assinatura";
import { createAdminClient } from "@/lib/supabase/admin";
import { executarPromptIA } from "@/services/ia/ia.service";
import { enviarMensagemIA } from "@/services/whatsapp/whatsapp.service";
import { ESTAGIOS_FOLLOWUP, preencherTemplate } from "./followup-vendas-templates";
import { avaliarEnvioAutomatico, janelaDaConfig, modoDoBot } from "@/services/whatsapp/trava-envio";

interface CardElegivel {
  id: string;
  titulo: string;
  sequencia_followup: number;
  ultima_resposta_cliente_em: string | null;
  cliente_id: string;
  cliente_nome: string;
}

async function gerarMensagemPersonalizada(template: string, nomeCliente: string, produto: string, resumoIA: string | null): Promise<string> {
  try {
    const resultado = await executarPromptIA({
      modulo: "followup_vendas",
      prompt: `Cliente: ${nomeCliente}\nProduto de interesse: ${produto}\n${resumoIA ? `Contexto da conversa: ${resumoIA}\n` : ""}\nModelo de mensagem a seguir (mantenha o tom e a ideia, pode ajustar levemente pro contexto, mas não mude o sentido nem alongue muito):\n"${template}"\n\nResponda APENAS com a mensagem final, sem aspas, sem explicação.`,
      sistema: "Você adapta mensagens curtas de follow-up de vendas pra WhatsApp, mantendo tom cordial e direto. Nunca invente informação que não está no modelo.",
      temperatura: 0.5,
    });
    return resultado.texto.trim() || preencherTemplate(template, nomeCliente, produto);
  } catch {
    // IA fora do ar — usa o template puro. Isso roda sem supervisão
    // humana, precisa sempre mandar algo mesmo se a IA falhar.
    return preencherTemplate(template, nomeCliente, produto);
  }
}

/**
 * Roda periodicamente (Vercel Cron) — verifica todo card com sequência
 * de recuperação ativa e decide se já passou tempo suficiente pra
 * disparar o próximo estágio (D+0 → D+1 → D+3 → D+5). Depois do D+5 sem
 * resposta, marca como "sem_retorno" e para de insistir, como definido.
 */
export async function processarFollowupsDeVenda(): Promise<{ processados: number; enviados: number; bloqueados: Record<string, number> }> {
  const supabase = createAdminClient();
  const bloqueados: Record<string, number> = {};
  const agora = new Date();
  // Modo do bot por loja (Fase C). Sem configuração = ASSISTENTE: o sistema não envia follow-up
  // sozinho; as sugestões comerciais (sugestoes-comerciais.service) assumem esse papel.
  const { data: configBot } = await supabase.from("configuracoes_bot").select("*").maybeSingle();
  const janela = janelaDaConfig(configBot);
  const modo = modoDoBot(configBot);

  const { data: configuracao } = await supabase.from("configuracoes_ia").select("*").maybeSingle();
  if (!configuracao?.ativo || !configuracao?.atendimento_automatico_ativo) {
    return { processados: 0, enviados: 0, bloqueados };
  }

  // Desde 23/12 os follow-ups do WhatsApp são da régua nova do atendimento
  // (atendimento-agendador.service.ts: 1 follow-up em 2h, pergunta de
  // encerrar em 1 dia, máximo 3 dias). Esta sequência antiga (D+0/D+1/D+3/D+5,
  // a que mandou "Oi {nome}" em setembro) não roda mais junto pra não
  // mandar mensagem dobrada pro cliente.
  bloqueados.substituido_pela_regua_do_atendimento = 1;
  if (bloqueados.substituido_pela_regua_do_atendimento) return { processados: 0, enviados: 0, bloqueados };

  if (modo !== "automatico") {
    bloqueados.modo_assistente = 1;
    return { processados: 0, enviados: 0, bloqueados };
  }

  const { data: cards } = await supabase
    .from("crm_cards")
    .select("id, titulo, sequencia_followup, ultima_resposta_cliente_em, cliente_id, cliente:clientes(nome)")
    .eq("status_recuperacao", "ativo")
    .not("ultima_resposta_cliente_em", "is", null)
    .lt("sequencia_followup", 4)
    .eq("perdido", false);

  const cardsElegiveis = (cards ?? []) as unknown as (CardElegivel & { cliente: { nome: string } })[];
  let enviados = 0;

  for (const card of cardsElegiveis) {
    const proximoEstagio = ESTAGIOS_FOLLOWUP[card.sequencia_followup]; // sequencia_followup=0 → índice 0 (D+0)
    if (!proximoEstagio) continue;

    const horasDesdeResposta = (Date.now() - new Date(card.ultima_resposta_cliente_em!).getTime()) / (1000 * 60 * 60);
    if (horasDesdeResposta < proximoEstagio.horasMinimas) continue;

    // Precisa da conversa aberta e sem IA pausada — se um humano assumiu
    // a conversa, o follow-up automático não deve disparar por cima.
    const { data: conversa } = await supabase
      .from("whatsapp_conversas")
      .select("*")
      .eq("card_id", card.id)
      .eq("ia_pausada", false)
      .maybeSingle();

    if (!conversa) continue;

    // Trava central (auditoria B-02/B-03): não contatar, horário e intervalo mínimo.
    const { data: ultimoAuto } = await supabase
      .from("whatsapp_mensagens")
      .select("criado_em")
      .eq("conversa_id", conversa.id)
      .eq("direcao", "saida")
      .eq("enviado_por_ia", true)
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    const veredito = avaliarEnvioAutomatico({
      agora,
      naoContatar: (conversa as { nao_contatar?: boolean }).nao_contatar === true,
      ultimoEnvioAutomaticoEm: ultimoAuto?.criado_em ?? null,
      janela,
    });
    if (!veredito.permitido) {
      bloqueados[veredito.motivo] = (bloqueados[veredito.motivo] ?? 0) + 1;
      if (veredito.motivo === "nao_contatar") {
        // Encerra a sequência de vez: quem pediu para parar não volta pra fila.
        await supabase.from("crm_cards").update({ status_recuperacao: "sem_retorno", proxima_acao: "Cliente pediu para não ser contatado" }).eq("id", card.id);
      }
      continue;
    }

    // Idempotência (auditoria B-05): reserva a etapa ANTES de enviar. Só quem
    // conseguir mover sequencia_followup de N para N+1 envia; uma segunda
    // execução concorrente (retry do cron, chamada manual) não acha a linha.
    const { data: reservado } = await supabase
      .from("crm_cards")
      .update({ sequencia_followup: proximoEstagio.numero })
      .eq("id", card.id)
      .eq("sequencia_followup", card.sequencia_followup)
      .select("id");
    if (!reservado || reservado.length === 0) {
      bloqueados.ja_processado = (bloqueados.ja_processado ?? 0) + 1;
      continue;
    }

    const { data: cardComResumo } = await supabase.from("crm_cards").select("resumo_ia").eq("id", card.id).maybeSingle();

    const mensagem = await gerarMensagemPersonalizada(
      proximoEstagio.template,
      card.cliente?.nome?.split(" ")[0] ?? "tudo bem",
      card.titulo,
      cardComResumo?.resumo_ia ?? null
    );

    try {
      await enviarMensagemIA({ conversaId: conversa.id, telefone: conversa.telefone, texto: mensagem, jidEnvio: conversa.jid_envio, assinatura: NOME_ASSINATURA_IA });
    } catch (err) {
      // Falhou o envio: devolve a etapa pra tentar de novo na próxima execução.
      await supabase.from("crm_cards").update({ sequencia_followup: card.sequencia_followup }).eq("id", card.id).eq("sequencia_followup", proximoEstagio.numero);
      console.error("Falha ao enviar follow-up de venda:", err);
      bloqueados.falha_envio = (bloqueados.falha_envio ?? 0) + 1;
      continue;
    }

    await supabase
      .from("crm_cards")
      .update({
        sequencia_followup: proximoEstagio.numero,
        status_recuperacao: proximoEstagio.ehFinal ? "sem_retorno" : "ativo",
        proxima_acao: proximoEstagio.ehFinal
          ? "Sequência de recuperação encerrada — sem resposta"
          : `Aguardando resposta após follow-up ${proximoEstagio.nome}`,
      })
      .eq("id", card.id);

    enviados += 1;
  }

  return { processados: cardsElegiveis.length, enviados, bloqueados };
}
