/**
 * Rotina diária da equipe, chamada a cada 5 min pelo pg_cron (fase295):
 * - 10h30 nos dias de trabalho: manda o checklist no WhatsApp da pessoa.
 * - Sem resposta do checklist até 12h: avisa o dono.
 * - 30 min antes da saída, se ainda faltar item: avisa o dono do que faltou.
 * - Sem ponto de chegada 30 min depois do horário: avisa o dono.
 * Cada aviso ao dono sai no máximo 1x por dia (tabela equipe_avisos_dono).
 *
 * E a leitura da resposta: quando a pessoa responde o checklist no
 * WhatsApp, a IA marca o que foi feito e confirma pra ela.
 */

import { createAdminClient } from "@/lib/supabase/admin";
import { mandarPraEquipe } from "@/services/ia/atendimento-agendador.service";
import { getActiveAIProvider } from "@/services/ia/providers/ia-provider-resolver";
import { carregarJornada, registrosDoDia, turnoDoDia, type JornadaLinha } from "./ponto.service";
import {
  ANTECEDENCIA_FECHAMENTO_MIN,
  HORA_CHECKLIST_MIN,
  interpretarJsonLeitura,
  itensDoDia,
  juntarEstado,
  lerRespostaSimples,
  mesmoTelefone,
  momentoBR,
  montarAvisoDonoPendencias,
  montarAvisoDonoSemChegada,
  montarAvisoDonoSemResposta,
  montarConfirmacaoChecklist,
  montarPromptLeitura,
  montarTextoChecklist,
  pendentes,
  PRAZO_RESPOSTA_CHECKLIST_MIN,
  PRAZO_SEM_CHEGADA_MIN,
  type EstadoChecklist,
  type ItemChecklist,
} from "./jornada";

type Admin = ReturnType<typeof createAdminClient>;

interface ChecklistLinha {
  id: string;
  usuario_id: string;
  data: string;
  itens: ItemChecklist[];
  estado: EstadoChecklist;
  enviado_em: string | null;
  respondido_em: string | null;
}

type TipoAvisoDono = "sem_chegada" | "checklist_sem_resposta" | "checklist_pendente";

export interface ResultadoRotina {
  checklistsEnviados: number;
  avisosDono: number;
  erros: string[];
}

export async function rodarRotinaEquipe(agora: Date = new Date()): Promise<ResultadoRotina> {
  const supabase = createAdminClient();
  const res: ResultadoRotina = { checklistsEnviados: 0, avisosDono: 0, erros: [] };

  const { data: jornadas, error } = await supabase
    .from("equipe_jornada")
    .select("*")
    .or("checklist_ativo.eq.true,avisar_dono_sem_chegada.eq.true");
  if (error) return { ...res, erros: [error.message] };
  if (!jornadas?.length) return res;

  const { data: config } = await supabase.from("configuracoes_ia").select("numero_vendedor_perguntas").maybeSingle();
  const dono = (config as { numero_vendedor_perguntas?: string | null } | null)?.numero_vendedor_perguntas ?? null;
  const m = momentoBR(agora);

  for (const j of jornadas as JornadaLinha[]) {
    try {
      const turno = turnoDoDia(j, agora);
      if (!turno) continue; // folga, domingo ou feriado
      const { data: perfil } = await supabase.from("usuarios").select("nome").eq("id", j.usuario_id).maybeSingle();
      const nome = (perfil as { nome?: string | null } | null)?.nome ?? null;
      const hoje = await registrosDoDia(supabase, j.usuario_id, m.data);
      const entrada = hoje.find((r) => r.tipo === "entrada");
      const horaEntrada = entrada ? momentoBR(new Date(entrada.registrado_em)).minutos : null;

      // Sem ponto de chegada.
      if (j.avisar_dono_sem_chegada && !entrada && m.minutos >= turno.entrada + PRAZO_SEM_CHEGADA_MIN && m.minutos < turno.saida) {
        if (await avisarDono(supabase, dono, j.usuario_id, m.data, "sem_chegada", montarAvisoDonoSemChegada(nome, turno.entrada))) res.avisosDono++;
      }

      if (!j.checklist_ativo || !j.telefone_whatsapp) continue;

      let checklist = await checklistDoDia(supabase, j.usuario_id, m.data);

      // 10h30: manda o checklist (se a pessoa sai antes disso, não manda).
      if (m.minutos >= HORA_CHECKLIST_MIN && m.minutos < turno.saida && !checklist?.enviado_em) {
        const itens = checklist?.itens ?? itensDoDia(m.diaSemana);
        const estado: EstadoChecklist = { ...(checklist?.estado ?? {}), ...(entrada ? { ponto: true } : {}) };
        if (!checklist) {
          const { data: novo, error: erroNovo } = await supabase
            .from("checklist_diario")
            .insert({ usuario_id: j.usuario_id, loja_id: j.loja_id, data: m.data, itens, estado })
            .select("*")
            .single();
          if (erroNovo) {
            if (erroNovo.code === "23505") continue; // outra rodada criou agora
            throw new Error(erroNovo.message);
          }
          checklist = novo as ChecklistLinha;
        }
        await mandarPraEquipe(supabase, [j.telefone_whatsapp], montarTextoChecklist({ nome, data: m.data, diaSemana: m.diaSemana, itens, estado, horaEntrada }));
        await supabase.from("checklist_diario").update({ enviado_em: agora.toISOString(), estado }).eq("id", checklist.id);
        res.checklistsEnviados++;
        continue;
      }

      if (!checklist?.enviado_em) continue;

      // Não respondeu até 12h.
      if (!checklist.respondido_em && m.minutos >= PRAZO_RESPOSTA_CHECKLIST_MIN) {
        if (await avisarDono(supabase, dono, j.usuario_id, m.data, "checklist_sem_resposta", montarAvisoDonoSemResposta(nome, m.data))) res.avisosDono++;
        continue;
      }

      // Fechamento do dia: ainda falta item.
      if (checklist.respondido_em && m.minutos >= turno.saida - ANTECEDENCIA_FECHAMENTO_MIN) {
        const estado = { ...checklist.estado, ...(entrada ? { ponto: true } : {}) };
        const faltam = pendentes(checklist.itens, estado);
        if (faltam.length && (await avisarDono(supabase, dono, j.usuario_id, m.data, "checklist_pendente", montarAvisoDonoPendencias(nome, m.data, faltam)))) res.avisosDono++;
      }
    } catch (err) {
      res.erros.push(`${j.usuario_id}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return res;
}

async function checklistDoDia(supabase: Admin, usuarioId: string, data: string): Promise<ChecklistLinha | null> {
  const { data: linha, error } = await supabase.from("checklist_diario").select("*").eq("usuario_id", usuarioId).eq("data", data).maybeSingle();
  if (error) throw new Error(`Não foi possível ler o checklist: ${error.message}`);
  return (linha as ChecklistLinha | null) ?? null;
}

/** Manda pro dono uma vez por dia por tipo. Devolve true se mandou. */
async function avisarDono(supabase: Admin, dono: string | null, usuarioId: string, data: string, tipo: TipoAvisoDono, texto: string): Promise<boolean> {
  if (!dono) return false;
  const { data: novo, error } = await supabase
    .from("equipe_avisos_dono")
    .upsert({ usuario_id: usuarioId, data, tipo, texto }, { onConflict: "usuario_id,data,tipo", ignoreDuplicates: true })
    .select("tipo");
  if (error) throw new Error(`Não foi possível registrar o aviso: ${error.message}`);
  if (!novo?.length) return false; // já avisado hoje
  try {
    await mandarPraEquipe(supabase, [dono], texto);
  } catch (err) {
    // Não mandou: apaga o registro pra tentar de novo na próxima rodada.
    await supabase.from("equipe_avisos_dono").delete().eq("usuario_id", usuarioId).eq("data", data).eq("tipo", tipo);
    throw err;
  }
  return true;
}

async function lerComIA(texto: string, itens: ItemChecklist[], estado: EstadoChecklist): Promise<EstadoChecklist> {
  try {
    const { provider } = await getActiveAIProvider();
    const { sistema, prompt } = montarPromptLeitura(texto, itens, estado);
    const r = await provider.completar({ sistema, prompt, formatoJson: true, temperatura: 0, maxTokens: 200 });
    const lido = interpretarJsonLeitura(r.texto, itens);
    if (lido) return lido;
  } catch (err) {
    console.error("IA não leu a resposta do checklist, usando leitura simples:", err);
  }
  return lerRespostaSimples(texto, itens);
}

/**
 * A mensagem que chegou é a resposta do checklist de hoje? Se for, marca os
 * itens e confirma pra pessoa. Devolve true quando tratou. A mensagem segue
 * gravada normalmente na conversa (a IA de clientes não responde a equipe).
 */
export async function tentarRespostaChecklist(telefone: string, texto: string | null | undefined, agora: Date = new Date()): Promise<boolean> {
  const conteudo = (texto ?? "").trim();
  if (!conteudo) return false;
  const supabase = createAdminClient();
  const { data: jornadas } = await supabase.from("equipe_jornada").select("*").eq("checklist_ativo", true);
  const j = ((jornadas ?? []) as JornadaLinha[]).find((x) => mesmoTelefone(x.telefone_whatsapp, telefone));
  if (!j?.telefone_whatsapp) return false;

  const m = momentoBR(agora);
  const checklist = await checklistDoDia(supabase, j.usuario_id, m.data);
  if (!checklist?.enviado_em) return false;

  const lido = await lerComIA(conteudo, checklist.itens, checklist.estado);
  if (Object.keys(lido).length === 0) return false; // conversa que não é sobre o checklist

  const hoje = await registrosDoDia(supabase, j.usuario_id, m.data);
  const estado = juntarEstado({ ...checklist.estado, ...(hoje.some((r) => r.tipo === "entrada") ? { ponto: true } : {}) }, lido);
  await supabase
    .from("checklist_diario")
    .update({ estado, respondido_em: agora.toISOString(), ultima_resposta: conteudo.slice(0, 2000) })
    .eq("id", checklist.id);
  await mandarPraEquipe(supabase, [j.telefone_whatsapp], montarConfirmacaoChecklist(checklist.itens, estado));
  return true;
}

/** Pra tela: jornada e checklist de hoje de uma pessoa. */
export async function checklistDeHoje(usuarioId: string, agora: Date = new Date()) {
  const supabase = createAdminClient();
  const [jornada, checklist] = await Promise.all([carregarJornada(supabase, usuarioId), checklistDoDia(supabase, usuarioId, momentoBR(agora).data)]);
  return { jornada, checklist };
}
