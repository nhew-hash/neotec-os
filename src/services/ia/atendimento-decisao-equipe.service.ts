import { NOME_ASSINATURA_IA } from "@/services/whatsapp/assinatura";
import { createAdminClient } from "@/lib/supabase/admin";
import { paraFormatoInternacionalBR, paraFormatoLocalBR } from "@/utils/telefone";
import { enviarMensagemIA } from "@/services/whatsapp/whatsapp.service";
import { executarPromptIA } from "./ia.service";
import { temLinkEstranho } from "./ia-atendimento.service";
import {
  finalTelefone,
  interpretarDecisaoEquipe,
  interpretarRespostaLivre,
  montarConfirmacaoDecisao,
  montarConfirmacaoRespostaCliente,
  montarPromptRespostaLivre,
  type EscolhaEquipe,
} from "./atendimento-aviso-equipe";
import { mandarPraEquipe } from "./atendimento-agendador.service";
import type { ControleIA } from "./atendimento-regua";

/**
 * Resposta da Julya/Nhew a um aviso da IA ("quem continua?" ou "a IA
 * precisa de você"). Aceita o formato curto ("1 6917" / "2 6917") e também
 * resposta livre ("pode seguir com a Bia", "deixa comigo", "leva uns 20
 * minutos"): aí a IA lê a resposta. Se for a informação que o cliente
 * pediu, a IA manda pro cliente e confirma pra quem respondeu.
 *
 * Devolve true quando a mensagem era uma resposta a um aviso e foi tratada.
 */
const VALIDADE_PERGUNTA_MS = 24 * 3600_000;
const EQUIPE_CONTINUA_MS = 12 * 3600_000;

type Admin = ReturnType<typeof createAdminClient>;

interface Pendente {
  id: string;
  telefone: string;
  jid_envio: string | null;
  ia_controle: ControleIA | null;
  cliente: { nome: string | null } | null;
}

export async function tentarDecisaoEquipe(telefoneRemetente: string, texto: string | null, agora = new Date()): Promise<boolean> {
  const conteudo = (texto ?? "").trim();
  if (!conteudo) return false;

  const supabase = createAdminClient();
  const { data: config } = await supabase.from("configuracoes_ia").select("numero_vendedor_perguntas, numero_aviso_equipe_horario").maybeSingle();
  const cfg = config as { numero_vendedor_perguntas?: string | null; numero_aviso_equipe_horario?: string | null } | null;
  const local = paraFormatoLocalBR(telefoneRemetente);
  const dono = (cfg?.numero_vendedor_perguntas ?? "").replace(/\D/g, "");
  const internos = [dono, (cfg?.numero_aviso_equipe_horario ?? "").replace(/\D/g, "")].filter((n) => n.length >= 8);
  const remetenteInterno = internos.find((n) => local.slice(-8) === n.slice(-8));
  if (!remetenteInterno) return false;
  const ehDono = remetenteInterno === dono;

  const desde = new Date(agora.getTime() - VALIDADE_PERGUNTA_MS).toISOString();
  const { data } = await supabase
    .from("whatsapp_conversas")
    .select("id, telefone, jid_envio, ia_controle, cliente:clientes(nome)")
    .eq("status", "aberta")
    .gte("ia_controle->>pergunta_pendente_em", desde)
    .limit(50);
  const pendentes = (data ?? []) as unknown as Pendente[];

  const tratada = pendentes.length > 0 && (await tratarResposta(supabase, pendentes, conteudo, remetenteInterno, agora));
  // O número do Nhew não grava conversa no fluxo normal, e a resposta tratada aqui não segue pro fluxo normal:
  // guarda pra não perder o que a equipe escreveu.
  if (tratada || ehDono) await guardarMensagemDaEquipe(supabase, remetenteInterno, conteudo, agora);
  return tratada;
}

async function tratarResposta(supabase: Admin, pendentes: Pendente[], conteudo: string, remetenteInterno: string, agora: Date): Promise<boolean> {

  // 1) Formato curto: "1 6917", "2", "pode continuar", "deixa comigo".
  const curta = interpretarDecisaoEquipe(conteudo);
  if (curta) {
    const alvo = curta.final ? pendentes.filter((p) => finalTelefone(p.telefone) === curta.final) : pendentes;
    if (alvo.length !== 1) {
      await pedirFinal(supabase, remetenteInterno, pendentes, curta.final);
      return true;
    }
    await aplicarEscolha(supabase, alvo[0], curta.escolha, remetenteInterno, agora);
    return true;
  }

  // 2) Resposta livre: a IA lê.
  let leitura;
  try {
    const r = await executarPromptIA({
      modulo: "atendimento_resposta_equipe",
      prompt: montarPromptRespostaLivre(
        conteudo,
        pendentes.map((p) => ({ final: finalTelefone(p.telefone), nome: p.cliente?.nome ?? null, motivo: p.ia_controle?.pergunta_motivo ?? null }))
      ),
      sistema: "Você lê respostas curtas da equipe de uma loja no WhatsApp e decide o que fazer. Responda só com JSON.",
      formatoJson: true,
      temperatura: 0.2,
      maxTokens: 500,
    });
    leitura = interpretarRespostaLivre(r.texto);
  } catch (err) {
    console.error("Falha ao ler a resposta da equipe", err);
    return false;
  }
  if (leitura.acao === "nada") return false;

  const alvo = leitura.final ? pendentes.filter((p) => finalTelefone(p.telefone) === leitura.final) : pendentes.length === 1 ? pendentes : [];
  if (alvo.length !== 1) {
    await pedirFinal(supabase, remetenteInterno, pendentes, leitura.final);
    return true;
  }
  const conversa = alvo[0];

  if (leitura.acao === "resposta_pro_cliente" && leitura.mensagemCliente) {
    const msg = leitura.mensagemCliente;
    if (temLinkEstranho(msg) || /\{[a-z_]+\}/i.test(msg)) {
      await mandarPraEquipe(supabase, [remetenteInterno], "Não consegui montar a resposta pro cliente com segurança. Responde ele direto pela conversa, por favor.");
      return true;
    }
    await enviarMensagemIA({ conversaId: conversa.id, telefone: conversa.telefone, texto: msg, jidEnvio: conversa.jid_envio, iaTipo: "responder", assinatura: NOME_ASSINATURA_IA });
    await supabase.from("whatsapp_ia_simulacoes").insert({
      conversa_id: conversa.id, tipo: "responder", decisao: "enviar", mensagem: msg, motivo: "resposta da equipe repassada", chamar_equipe: false, enviada: true,
    });
    const ctl: ControleIA = { ...(conversa.ia_controle ?? {}), pergunta_pendente_em: null, ia_continua_desde: agora.toISOString(), equipe_ate: null };
    await supabase.from("whatsapp_conversas").update({ ia_controle: ctl }).eq("id", conversa.id);
    await mandarPraEquipe(supabase, [remetenteInterno], montarConfirmacaoRespostaCliente(conversa.cliente?.nome ?? null, conversa.telefone, msg));
    return true;
  }

  await aplicarEscolha(supabase, conversa, leitura.acao === "ia_continua" ? "ia" : "equipe", remetenteInterno, agora);
  return true;
}

async function aplicarEscolha(supabase: Admin, conversa: Pendente, escolha: EscolhaEquipe, remetente: string, agora: Date): Promise<void> {
  const ctl: ControleIA = { ...(conversa.ia_controle ?? {}), pergunta_pendente_em: null };
  if (escolha === "ia") {
    ctl.ia_continua_desde = agora.toISOString();
    ctl.equipe_ate = null;
    // Se a IA tinha deixado a última mensagem do cliente pra equipe, agora ela responde.
    const { data: ultimaEntrada } = await supabase
      .from("whatsapp_mensagens")
      .select("id")
      .eq("conversa_id", conversa.id)
      .eq("direcao", "entrada")
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (ultimaEntrada) ctl.pulados = (ctl.pulados ?? []).filter((k) => !k.startsWith(`${ultimaEntrada.id}:`));
  } else {
    ctl.equipe_ate = new Date(agora.getTime() + EQUIPE_CONTINUA_MS).toISOString();
  }
  await supabase.from("whatsapp_conversas").update({ ia_controle: ctl }).eq("id", conversa.id);
  await mandarPraEquipe(supabase, [remetente], montarConfirmacaoDecisao(escolha, conversa.cliente?.nome ?? null, conversa.telefone));
}

async function pedirFinal(supabase: Admin, remetente: string, pendentes: Pendente[], finalDito: string | null): Promise<void> {
  const finais = pendentes.map((p) => `${finalTelefone(p.telefone)}${p.cliente?.nome ? ` (${p.cliente.nome})` : ""}`).join(", ");
  const msg = finalDito
    ? `Não achei atendimento com final ${finalDito} esperando resposta. Os que esperam: ${finais}.`
    : `Tem mais de um atendimento esperando (${finais}). Manda com o final do telefone, por exemplo *1 ${finalTelefone(pendentes[0].telefone)}*.`;
  await mandarPraEquipe(supabase, [remetente], msg);
}

/** Grava a mensagem da equipe na conversa daquele número, pra ficar no histórico. */
async function guardarMensagemDaEquipe(supabase: Admin, numeroLocal: string, conteudo: string, quando: Date): Promise<void> {
  const numero = paraFormatoInternacionalBR(numeroLocal);
  const { data: conversa } = await supabase
    .from("whatsapp_conversas")
    .select("id")
    .in("telefone", [numero, numeroLocal])
    .order("ultima_mensagem_em", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (!conversa) return;
  await supabase.from("whatsapp_mensagens").insert({ conversa_id: conversa.id, direcao: "entrada", tipo: "texto", conteudo, status_entrega: "entregue", criado_em: quando.toISOString() });
}
