import { createAdminClient } from "@/lib/supabase/admin";
import { paraFormatoLocalBR } from "@/utils/telefone";
import { finalTelefone, interpretarDecisaoEquipe, montarConfirmacaoDecisao } from "./atendimento-aviso-equipe";
import { mandarPraEquipe } from "./atendimento-agendador.service";
import type { ControleIA } from "./atendimento-regua";

/**
 * Resposta da Julya/Nhew à pergunta "posso continuar o atendimento ou você
 * continua?" (ou ao aviso de que a IA passou um caso): "1 6917" = IA
 * continua, "2 6917" = equipe continua (IA fora da conversa por 12h).
 *
 * Devolve true quando a mensagem era uma dessas respostas e foi tratada —
 * aí ela não segue o caminho normal de mensagem recebida.
 */
const VALIDADE_PERGUNTA_MS = 24 * 3600_000;
const EQUIPE_CONTINUA_MS = 12 * 3600_000;

interface Pendente {
  id: string;
  telefone: string;
  ia_controle: ControleIA | null;
  cliente: { nome: string | null } | null;
}

export async function tentarDecisaoEquipe(telefoneRemetente: string, texto: string | null, agora = new Date()): Promise<boolean> {
  const decisao = interpretarDecisaoEquipe(texto);
  if (!decisao) return false;

  const supabase = createAdminClient();
  const { data: config } = await supabase.from("configuracoes_ia").select("numero_vendedor_perguntas, numero_aviso_equipe_horario").maybeSingle();
  const cfg = config as { numero_vendedor_perguntas?: string | null; numero_aviso_equipe_horario?: string | null } | null;
  const local = paraFormatoLocalBR(telefoneRemetente);
  const internos = [cfg?.numero_vendedor_perguntas, cfg?.numero_aviso_equipe_horario].map((n) => (n ?? "").replace(/\D/g, "")).filter((n) => n.length >= 8);
  const remetenteInterno = internos.find((n) => local.slice(-8) === n.slice(-8));
  if (!remetenteInterno) return false;

  const desde = new Date(agora.getTime() - VALIDADE_PERGUNTA_MS).toISOString();
  const { data } = await supabase
    .from("whatsapp_conversas")
    .select("id, telefone, ia_controle, cliente:clientes(nome)")
    .eq("status", "aberta")
    .gte("ia_controle->>pergunta_pendente_em", desde)
    .limit(50);
  const pendentes = (data ?? []) as unknown as Pendente[];
  const alvo = decisao.final ? pendentes.filter((p) => finalTelefone(p.telefone) === decisao.final) : pendentes;

  if (alvo.length !== 1) {
    // Parece resposta, mas não dá pra saber de quem: pede o final do telefone.
    if (pendentes.length === 0) return false;
    const exemplo = finalTelefone(pendentes[0].telefone);
    const msg = alvo.length === 0 && decisao.final
      ? `Não achei atendimento com final ${decisao.final} esperando resposta. Os finais esperando: ${pendentes.map((p) => finalTelefone(p.telefone)).join(", ")}.`
      : `Tem mais de um atendimento esperando. Manda com o final do telefone, por exemplo *1 ${exemplo}*.`;
    await mandarPraEquipe(supabase, [remetenteInterno], msg);
    return true;
  }

  const conversa = alvo[0];
  const ctl: ControleIA = { ...(conversa.ia_controle ?? {}), pergunta_pendente_em: null };
  if (decisao.escolha === "ia") {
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
  await mandarPraEquipe(supabase, [remetenteInterno], montarConfirmacaoDecisao(decisao.escolha, conversa.cliente?.nome ?? null, conversa.telefone));
  return true;
}
