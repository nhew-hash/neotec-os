import { NextResponse, type NextRequest } from "next/server";
import { bridgeAutenticado } from "@/services/whatsapp/providers/bridge-auth";
import { registrarEtiqueta } from "@/services/whatsapp/etiquetas.service";

/** A Bridge avisa que uma etiqueta do WhatsApp Business foi criada, editada ou apagada. */
export async function POST(request: NextRequest) {
  if (!bridgeAutenticado(request)) return new NextResponse("Não autorizado", { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; nome?: string; cor?: number; apagada?: boolean } | null;
  if (!body?.id) return NextResponse.json({ ok: false, erro: "id obrigatório" }, { status: 400 });
  try {
    await registrarEtiqueta({ id: String(body.id), nome: body.nome ?? "", cor: Number(body.cor ?? 0), apagada: !!body.apagada });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, erro: err instanceof Error ? err.message : "Erro desconhecido" }, { status: 500 });
  }
}
