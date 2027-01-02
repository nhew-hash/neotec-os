import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarMensagemIA } from "@/services/whatsapp/whatsapp.service";
import { NOME_ASSINATURA_IA } from "@/services/whatsapp/assinatura";
import { paraFormatoInternacionalBR } from "@/utils/telefone";
import { PREFIXO_PRIMEIRA_MENSAGEM_LEAD, podeMandarPrimeiraMensagem, type MotivoNaoEnviar } from "./primeira-mensagem-lead";

const soDigitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

/**
 * Manda a primeira mensagem da Aline pro número do formulário. Nunca lança:
 * o lead já está salvo, e uma falha aqui só quer dizer que a equipe chama.
 */
export async function enviarPrimeiraMensagemLead(telefoneLocal: string, texto: string, agora = new Date()): Promise<{ enviada: boolean; motivo: MotivoNaoEnviar | "erro" }> {
  try {
    const admin = createAdminClient();
    const { data: config } = await admin.from("configuracoes_ia").select("*").maybeSingle();
    const c = config as { ativo?: boolean; atendimento_automatico_ativo?: boolean; atendimento_modo_teste?: boolean; numero_vendedor_perguntas?: string | null; numero_aviso_equipe_horario?: string | null; numero_resumo_equipe?: string | null } | null;
    const numero = paraFormatoInternacionalBR(telefoneLocal);
    const internos = [c?.numero_vendedor_perguntas, c?.numero_aviso_equipe_horario, c?.numero_resumo_equipe].map(soDigitos).filter((n) => n.length >= 8);
    const numeroInterno = internos.some((n) => soDigitos(numero).endsWith(n.slice(-10)) || n.endsWith(soDigitos(telefoneLocal).slice(-10)));

    const { data: existente } = await admin
      .from("whatsapp_conversas")
      .select("id, jid_envio, nao_contatar, ia_pausada")
      .in("telefone", [numero, telefoneLocal])
      .order("ultima_mensagem_em", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();

    let ultimaPrimeira: Date | null = null;
    if (existente) {
      const { data: msg } = await admin
        .from("whatsapp_mensagens")
        .select("criado_em")
        .eq("conversa_id", existente.id)
        .eq("enviado_por_ia", true)
        .like("conteudo", `%${PREFIXO_PRIMEIRA_MENSAGEM_LEAD}%`)
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      ultimaPrimeira = msg?.criado_em ? new Date(msg.criado_em) : null;
    }

    const motivo = podeMandarPrimeiraMensagem({
      iaAtiva: Boolean(c?.ativo && c?.atendimento_automatico_ativo),
      modoTeste: c?.atendimento_modo_teste !== false,
      naoContatar: Boolean(existente?.nao_contatar),
      iaPausada: Boolean(existente?.ia_pausada),
      numeroInterno,
      ultimaPrimeiraMensagemEm: ultimaPrimeira,
      agora,
    });
    if (motivo) return { enviada: false, motivo };

    let alvo = existente as { id: string; jid_envio: string | null } | null;
    if (!alvo) {
      const { data: nova, error } = await admin.from("whatsapp_conversas").insert({ telefone: numero, status: "aberta" }).select("id, jid_envio").single();
      if (error || !nova) throw new Error(error?.message ?? "conversa não criada");
      alvo = nova as { id: string; jid_envio: string | null };
    }
    const enviada = await enviarMensagemIA({ conversaId: alvo.id, telefone: numero, texto, jidEnvio: alvo.jid_envio, iaTipo: "responder", assinatura: NOME_ASSINATURA_IA });
    return { enviada: enviada.status_entrega !== "erro", motivo: null };
  } catch (err) {
    console.error("[funis] Falha ao mandar a primeira mensagem do lead:", err);
    return { enviada: false, motivo: "erro" };
  }
}
