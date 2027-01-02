import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { cronAutorizado } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { rodarRotinaEquipe } from "@/services/equipe/rotina-equipe.service";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Checklist diário e avisos da equipe. Chamada a cada 5 min pelo pg_cron
 * (migration fase295), com o mesmo segredo do agendador da IA
 * (configuracoes_ia.agendador_segredo). Sem chave ligada em
 * equipe_jornada, não manda nada.
 */
export async function POST(request: NextRequest) {
  if (!(await autorizado(request))) return new NextResponse("Não autorizado", { status: 401 });
  const resultado = await rodarRotinaEquipe();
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
