import { NextResponse, type NextRequest } from "next/server";
import { bridgeAutenticado } from "@/services/whatsapp/providers/bridge-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { processarMensagemGrupo, type CorpoMensagemGrupo } from "@/services/importacao-fornecedores/mensagem-grupo.service";

// Aplicar uma lista grande (diff + reprecificação + aviso no WhatsApp) pode
// passar do limite padrão; se a função cair no meio, a lista não entra.
export const maxDuration = 60;

/**
 * O Bridge chama isso pra toda mensagem de GRUPO (comunidade), quando a
 * instância roda com `PROCESSAR_GRUPOS=true`. Grupo não cadastrado vira
 * rascunho inativo; grupo de fornecedor ativo tem TODA mensagem registrada
 * em `import_mensagens_recebidas` (ver `processarMensagemGrupo`).
 * Erro responde 500 — o Bridge tenta de novo.
 */
export async function POST(request: NextRequest) {
  if (!bridgeAutenticado(request)) {
    return new NextResponse("Não autorizado", { status: 401 });
  }
  const body: CorpoMensagemGrupo = await request.json();
  const r = await processarMensagemGrupo(createAdminClient(), body);
  return NextResponse.json(r, { status: r.ok ? 200 : 500 });
}
