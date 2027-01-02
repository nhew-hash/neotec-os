/**
 * Bater o ponto (aba Ponto, pelo celular). A hora é sempre a do servidor —
 * quem bate não escolhe horário. Grava com a service role porque a RLS só
 * deixa a equipe LER o próprio ponto (ninguém grava direto pelo navegador).
 */

import { createAdminClient } from "@/lib/supabase/admin";
import { diaDaLoja } from "@/services/ia/feriados";
import { mandarPraEquipe } from "@/services/ia/atendimento-agendador.service";
import {
  avaliarBatida,
  horarioPrevisto,
  lerEscala,
  momentoBR,
  montarAvisoPonto,
  paraHHMM,
  proximoTipo,
  resumirAtrasos,
  TOLERANCIA_PADRAO_MIN,
  type ResultadoBatida,
  type TipoPonto,
  type TurnoDia,
} from "./jornada";

type Admin = ReturnType<typeof createAdminClient>;

export interface JornadaLinha {
  usuario_id: string;
  loja_id: string | null;
  telefone_whatsapp: string | null;
  escala: unknown;
  tolerancia_min: number | null;
  avisos_ponto_whatsapp: boolean;
  checklist_ativo: boolean;
  avisar_dono_sem_chegada: boolean;
}

export interface RegistroPonto {
  id: string;
  usuario_id: string;
  data: string;
  tipo: TipoPonto;
  registrado_em: string;
  previsto: string | null;
  situacao: ResultadoBatida["situacao"] | null;
  minutos: number;
  aviso_whatsapp: string | null;
}

export async function carregarJornada(supabase: Admin, usuarioId: string): Promise<JornadaLinha | null> {
  const { data, error } = await supabase.from("equipe_jornada").select("*").eq("usuario_id", usuarioId).maybeSingle();
  if (error) throw new Error(`Não foi possível ler a jornada: ${error.message}`);
  return (data as JornadaLinha | null) ?? null;
}

/** Turno de hoje. Feriado e dia de folga = null (o ponto fica registrado como folga). */
export function turnoDoDia(jornada: JornadaLinha | null, agora: Date): TurnoDia | null {
  if (!jornada) return null;
  if (diaDaLoja(agora).tipo === "feriado") return null;
  return lerEscala(jornada.escala)[momentoBR(agora).diaSemana] ?? null;
}

export async function registrosDoDia(supabase: Admin, usuarioId: string, data: string): Promise<RegistroPonto[]> {
  const { data: linhas, error } = await supabase
    .from("ponto_registros")
    .select("*")
    .eq("usuario_id", usuarioId)
    .eq("data", data)
    .order("registrado_em", { ascending: true });
  if (error) throw new Error(`Não foi possível ler o ponto: ${error.message}`);
  return (linhas ?? []) as RegistroPonto[];
}

export interface ResultadoBaterPonto {
  tipo: TipoPonto;
  hora: number;
  resultado: ResultadoBatida;
  aviso: "enviado" | "erro" | "desligado";
}

/** Intervalo mínimo entre duas batidas (evita toque duplo no botão). */
const INTERVALO_MINIMO_MS = 2 * 60_000;

export async function baterPonto(usuarioId: string, agora: Date = new Date()): Promise<ResultadoBaterPonto> {
  const supabase = createAdminClient();
  const [{ data: perfil }, jornada] = await Promise.all([
    supabase.from("usuarios").select("loja_id").eq("id", usuarioId).maybeSingle(),
    carregarJornada(supabase, usuarioId),
  ]);
  const m = momentoBR(agora);
  const turno = turnoDoDia(jornada, agora);
  const hoje = await registrosDoDia(supabase, usuarioId, m.data);

  const ultimo = hoje[hoje.length - 1];
  if (ultimo && agora.getTime() - new Date(ultimo.registrado_em).getTime() < INTERVALO_MINIMO_MS) {
    throw new Error("Você acabou de bater o ponto. Espere um pouquinho antes de bater o próximo.");
  }

  const tipo = proximoTipo(turno, hoje.map((r) => r.tipo));
  if (!tipo) throw new Error("Você já bateu todos os pontos de hoje.");

  const resultado = avaliarBatida(turno, tipo, m.minutos, jornada?.tolerancia_min ?? TOLERANCIA_PADRAO_MIN);
  const { data: inserido, error } = await supabase
    .from("ponto_registros")
    .insert({
      usuario_id: usuarioId,
      loja_id: (perfil as { loja_id?: string | null } | null)?.loja_id ?? jornada?.loja_id ?? null,
      data: m.data,
      tipo,
      registrado_em: agora.toISOString(),
      previsto: resultado.previsto == null ? null : paraHHMM(resultado.previsto),
      situacao: resultado.situacao,
      minutos: resultado.minutos,
    })
    .select("id")
    .single();
  if (error || !inserido) {
    if (error?.code === "23505") throw new Error("Esse ponto já foi batido agora há pouco.");
    throw new Error(`Não foi possível registrar o ponto: ${error?.message}`);
  }

  let aviso: ResultadoBaterPonto["aviso"] = "desligado";
  if (jornada?.avisos_ponto_whatsapp && jornada.telefone_whatsapp) {
    try {
      const inicioMes = `${m.data.slice(0, 8)}01`;
      const { data: doMes } = await supabase
        .from("ponto_registros")
        .select("situacao, minutos")
        .eq("usuario_id", usuarioId)
        .gte("data", inicioMes)
        .lte("data", m.data);
      const seguinte = proximoTipo(turno, [...hoje.map((r) => r.tipo), tipo]);
      const texto = montarAvisoPonto({
        tipo,
        hora: m.minutos,
        resultado,
        mes: resumirAtrasos(m.data, (doMes ?? []) as { situacao: string | null; minutos: number | null }[]),
        proximo: seguinte && turno ? { tipo: seguinte, previsto: horarioPrevisto(turno, seguinte) } : null,
      });
      await mandarPraEquipe(supabase, [jornada.telefone_whatsapp], texto);
      aviso = "enviado";
    } catch (err) {
      console.error("Falha ao avisar o ponto no WhatsApp:", err);
      aviso = "erro";
    }
  }
  await supabase.from("ponto_registros").update({ aviso_whatsapp: aviso }).eq("id", inserido.id);

  return { tipo, hora: m.minutos, resultado, aviso };
}
