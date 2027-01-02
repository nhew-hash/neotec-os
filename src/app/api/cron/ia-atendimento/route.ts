import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { cronAutorizado } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { rodarAtendimentoIA } from "@/services/ia/atendimento-agendador.service";

// Cada rodada atende no máximo 3 conversas (cada uma é uma chamada de IA).
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Chamada a cada minuto pelo pg_cron do Supabase (migration fase290) — o
 * cron da Vercel no plano gratuito só roda 1x por dia, e a régua precisa
 * olhar as conversas de minuto em minuto (6 min de espera pela equipe).
 *
 * Aceita o CRON_SECRET da Vercel (Bearer) ou o segredo do agendador
 * guardado em configuracoes_ia.agendador_segredo (header x-agendador-segredo),
 * que é o que o pg_cron manda — assim não precisa copiar segredo nenhum
 * da Vercel pro banco.
 */
export async function POST(request: NextRequest) {
  if (!(await autorizado(request))) return new NextResponse("Não autorizado", { status: 401 });
  const resultado = await rodarAtendimentoIA();
  return NextResponse.json(resultado);
}

export const GET = POST;

async function autorizado(request: NextRequest): Promise<boolean> {
  if (cronAutorizado(process.env.CRON_SECRET, request.headers.get("authorization"))) return true;
  const recebido = request.headers.get("x-agendador-segredo");
  if (!recebido || recebido.length < 32) return false;
  const { data } = await createAdminClient().from("configuracoes_ia").select("agendador_segredo").maybeSingle();
  const esperado = (data as { agendador_segredo?: string | null } | null)?.agendador_segredo;
  if (!esperado) return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  return a.length === b.length && timingSafeEqual(a, b);
}
