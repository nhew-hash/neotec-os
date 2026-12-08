import { NextResponse, type NextRequest } from "next/server";
import { bridgeAutenticado } from "@/services/whatsapp/providers/bridge-auth";
import { registrarEtiquetaConversa } from "@/services/whatsapp/etiquetas.service";

/** A Bridge avisa que uma etiqueta foi colocada ou tirada de uma conversa no celular. */
export async function POST(request: NextRequest) {
  if (!bridgeAutenticado(request)) return new NextResponse("Não autorizado", { status: 401 });
  const body = (await request.json().catch(() => null)) as { telefone?: string; jid?: string; etiquetaId?: string; acao?: string } | null;
  if (!body?.telefone || !body.etiquetaId || (body.acao !== "adicionar" && body.acao !== "remover")) {
    return NextResponse.json({ ok: false, erro: "telefone, etiquetaId e acao são obrigatórios" }, { status: 400 });
  }
  try {
    const r = await registrarEtiquetaConversa({ telefone: body.telefone, jid: body.jid ?? null, etiquetaId: String(body.etiquetaId), acao: body.acao });
    return NextResponse.json({ ok: true, resultado: r });
  } catch (err) {
    return NextResponse.json({ ok: false, erro: err instanceof Error ? err.message : "Erro desconhecido" }, { status: 500 });
  }
}
