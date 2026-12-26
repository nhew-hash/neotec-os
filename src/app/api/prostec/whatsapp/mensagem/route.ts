import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { segredoConfere } from "@/services/whatsapp/webhook-assinatura";
import { paraFormatoInternacionalBR } from "@/utils/telefone";

// Junta rajada (4 s) + IA + espaçamento anti-ban do envio.
export const maxDuration = 60;

/** Bridge da Prostec chama a cada mensagem nova recebida. Payload real do Bridge: telefone, nomeContato, tipo, conteudo, idExterno, jidOriginal, midiaBase64?, midiaMimeType?. */
export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-bridge-secret");
  if (!segredoConfere(secret, process.env.WHATSAPP_PROSTEC_BRIDGE_SECRET)) {
    return new NextResponse("Não autorizado", { status: 401 });
  }

  try {
    const body = await request.json();
    const telefone = body.telefone as string;
    const tipo = body.tipo as string;
    const conteudo = body.conteudo as string;
    const idExterno = body.idExterno as string | undefined;
    // O Bridge manda false quando "telefone" na verdade é um LID cru do
    // WhatsApp (não conseguiu resolver o número real) — ver comentário em
    // processarMensagemRecebidaIara. Ausente (Bridge antigo) = confiável.
    const telefoneConfiavel = body.telefoneConfiavel !== false;
    if (!telefone) return NextResponse.json({ ok: false, erro: "telefone é obrigatório" }, { status: 400 });

    const chaveIdempotencia = idExterno ?? createHash("sha256").update(`${telefone}:${conteudo}:${Math.floor(Date.now() / 60_000)}`).digest("hex");

    const admin = createAdminClient();
    const { error: erroInsert } = await admin.from("prostec_mensagens_processadas").insert({ message_id: chaveIdempotencia });
    if (erroInsert) {
      if (erroInsert.code === "23505") return NextResponse.json({ ok: true, duplicada: true });
      throw new Error(erroInsert.message);
    }

    // NEONEX (Fase 291): quem chega pelos anúncios escreve primeiro, então
    // ainda não tem conversa. Número sem conversa (ou com conversa de
    // anúncio) vai pro atendimento da Neonex, se ele estiver ligado.
    // Conversa de prospecção da Iara (canal "prostec") segue com a Iara.
    const telefoneNormalizado = paraFormatoInternacionalBR(telefone);
    const { data: conversaExistente } = await admin
      .from("prostec_conversas")
      .select("id, canal")
      .eq("telefone", telefoneNormalizado)
      .maybeSingle();
    const { atendimentoNeonexLigado, processarMensagemNeonex } = await import("@/services/neonex/neonex-whatsapp.service");
    const ehConversaNeonex = conversaExistente?.canal === "neonex_anuncio";
    if (ehConversaNeonex || (!conversaExistente && telefoneConfiavel && (await atendimentoNeonexLigado()))) {
      await processarMensagemNeonex({
        telefone: telefoneNormalizado,
        texto: conteudo || "",
        tipo: tipo || "texto",
        nomeContato: typeof body.nomeContato === "string" ? body.nomeContato : null,
        conversaId: conversaExistente?.id ?? null,
      });
      return NextResponse.json({ ok: true, neonex: true });
    }

    // A Iara só entende texto por enquanto — imagem/áudio/documento
    // fica registrado (pra staff ver na conversa depois), mas não gera
    // resposta automática do bot (evita responder "certo" pra uma
    // legenda de foto que não tem nada a ver com o texto real).
    if (tipo && tipo !== "texto") {
      return NextResponse.json({ ok: true, ignorado: "tipo de mídia não processado pela Iara ainda" });
    }

    const { processarMensagemRecebidaIara } = await import("@/services/prostec/whatsapp/prostec-bot.service");
    await processarMensagemRecebidaIara(telefone, conteudo || "", telefoneConfiavel);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Erro ao processar mensagem da Prostec:", err);
    return NextResponse.json({ ok: false });
  }
}
