import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "crypto";
import { bridgeAutenticado } from "@/services/whatsapp/providers/bridge-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { processarMensagemFornecedor } from "@/services/importacao-fornecedores/orquestrador";
import { aplicarListaFornecedor } from "@/services/importacao-fornecedores/aplicacao.service";
import { montarResumoWhatsApp, nomeFornecedor } from "@/services/importacao-fornecedores/resumo";
import { WhatsAppWebProvider } from "@/services/whatsapp/providers/whatsapp-web.provider";
import { paraFormatoInternacionalBR } from "@/utils/telefone";
import type { Fornecedor } from "@/services/importacao-fornecedores/classificador";

interface CorpoMensagemGrupo {
  grupoId: string;
  nomeGrupo?: string;
  autor: string;
  autorConfiavel: boolean;
  autorNome?: string;
  tipo: "texto" | "imagem" | "documento" | "audio";
  conteudo: string;
  idExterno: string;
  encaminhada: boolean;
}

/** Formatos de lista que o sistema sabe ler. Fornecedor novo escolhe um deles em `import_fontes.formato_lista`. */
const FORMATOS_VALIDOS: Fornecedor[] = ["goat", "realeza"];

/** Parser usado pra esta fonte: `formato_lista` se configurado, senão o próprio nome (Goat/Realeza). */
function formatoDaFonte(fonte: { fornecedor: string; formato_lista?: string | null }): Fornecedor | null {
  const formato = (fonte.formato_lista || fonte.fornecedor) as Fornecedor;
  return FORMATOS_VALIDOS.includes(formato) ? formato : null;
}

/** WhatsApp do dono que recebe o resumo de cada lista (configurável por env). */
const NUMERO_NOTIFICACAO = process.env.IMPORTACAO_NOTIFICAR_WHATSAPP || "34933001898";

/**
 * O Bridge chama isso pra toda mensagem de GRUPO (comunidade), quando a
 * instância roda com `PROCESSAR_GRUPOS=true` — mesma instância/número já
 * usado pro CRM (loja), não uma segunda instância dedicada. A maioria
 * dos grupos que essa mesma conta participa NUNCA vai estar cadastrada
 * em `import_fontes`, então isso ignora silenciosamente qualquer grupo
 * não configurado como fonte de fornecedor (só registra o grupo como
 * rascunho pra aparecer na tela de configuração).
 */
export async function POST(request: NextRequest) {
  if (!bridgeAutenticado(request)) {
    return new NextResponse("Não autorizado", { status: 401 });
  }

  const body: CorpoMensagemGrupo = await request.json();
  const admin = createAdminClient();

  try {
    const { data: fonte } = await admin.from("import_fontes").select("*").eq("grupo_id", body.grupoId).maybeSingle();

    if (!fonte) {
      // Primeira vez que esse grupo aparece — vira rascunho inativo, só
      // pra você achar fácil na tela de configuração (Estoque > Importação
      // de fornecedores > Fontes) e apontar o fornecedor certo, sem ter
      // que catar o JID no log do servidor.
      await admin.from("import_fontes").insert({
        fornecedor: "desconhecido",
        grupo_id: body.grupoId,
        nome_grupo: body.nomeGrupo ?? null,
        ativo: false,
      });
      return NextResponse.json({ ok: true, ignorado: "grupo_nao_configurado" });
    }

    const formato = formatoDaFonte(fonte);
    if (!fonte.ativo || fonte.fornecedor === "desconhecido" || !formato) {
      return NextResponse.json({ ok: true, ignorado: "fonte_inativa" });
    }

    if (fonte.autores_permitidos?.length && !fonte.autores_permitidos.includes(body.autor)) {
      return NextResponse.json({ ok: true, ignorado: "autor_nao_permitido" });
    }

    // Lista pode vir como foto/documento com o texto na LEGENDA (o Bridge já
    // manda a legenda em `conteudo`). Só não tem texto quando o conteúdo é o
    // marcador "[imagem]"/"[documento]" ou vazio; áudio nunca é lista.
    const semTexto = !body.conteudo?.trim() || /^\[\w+\]$/.test(body.conteudo.trim()) || body.tipo === "audio";
    if (semTexto) {
      return NextResponse.json({ ok: true, ignorado: "sem_texto" });
    }

    // Idempotência: mesmo id_externo + mesmo conteúdo nunca reprocessa;
    // se a MESMA mensagem foi editada (conteúdo mudou), hash muda e
    // reprocessa — mensagem antiga já aplicada não é desfeita sozinha.
    const hashConteudo = createHash("sha256").update(body.conteudo).digest("hex");
    const { data: jaProcessada } = await admin
      .from("import_mensagens_processadas")
      .select("id")
      .eq("id_externo", body.idExterno)
      .eq("hash_conteudo", hashConteudo)
      .maybeSingle();
    if (jaProcessada) {
      return NextResponse.json({ ok: true, ignorado: "ja_processada" });
    }

    const fornecedor: string = fonte.fornecedor;
    const processado = processarMensagemFornecedor(body.conteudo, formato);

    // Marca como processada só DEPOIS de aplicar com sucesso (ver mais
    // abaixo) — se marcasse aqui e `aplicarListaFornecedor` explodisse no
    // meio, a mensagem nunca seria tentada de novo mesmo reenviando a
    // mesma lista (risco apontado na investigação de 23/09/2026).
    const marcarMensagemProcessada = () =>
      admin.from("import_mensagens_processadas").insert({
        id_externo: body.idExterno,
        hash_conteudo: hashConteudo,
        fonte_id: fonte.id,
        grupo_id: body.grupoId,
        autor: body.autor,
      });

    if (processado.classificacao === "tipo_desconhecido") {
      // Parece lista (vários preços), mas o tipo não foi reconhecido. Antes
      // era marcada como processada em silêncio: a lista "sumia" (foi o que
      // aconteceu com a lista de Mac/AirPods da Realeza). Agora fica no
      // histórico de importações e o dono é avisado no WhatsApp pessoal.
      const aviso = `⚠️ ${nomeFornecedor(fornecedor)} — recebi uma lista que NÃO consegui identificar, então NADA foi cadastrado.\n${processado.motivoIncerteza ?? ""}\nConfira em Estoque → Importação automática (histórico).`;
      await admin.from("import_execucoes").insert({
        fonte_id: fonte.id,
        fornecedor,
        tipo_lista: "desconhecido",
        mensagem_id_externo: body.idExterno,
        mensagem_bruta: body.conteudo,
        aplicado: false,
        travada_por_seguranca: true,
        motivo_trava: processado.motivoIncerteza ?? "Tipo de lista não identificado",
        resumo_whatsapp: aviso,
      });
      await marcarMensagemProcessada();
      await new WhatsAppWebProvider().enviarTexto(paraFormatoInternacionalBR(NUMERO_NOTIFICACAO), aviso);
      return NextResponse.json({ ok: true, classificacao: processado.classificacao });
    }

    if (processado.classificacao !== "lista" || !processado.resultado || !processado.tipoLista) {
      // "ignorar" (comentário solto no grupo) — não é lista, não faz nada,
      // não precisa responder. Sem escrita arriscada, pode marcar direto.
      await marcarMensagemProcessada();
      return NextResponse.json({ ok: true, classificacao: processado.classificacao });
    }

    // O parser marca o item com o FORMATO (goat/realeza); aqui vira o
    // fornecedor de verdade da fonte (escopo de substituição próprio) e,
    // quando a lista não diz onde está o aparelho (Realeza não diz, Goat
    // diz "UDI"/"ARI"...), assume o estoque padrão cadastrado na fonte.
    const estoquePadrao: string | null = fonte.estoque_padrao?.trim() || null;
    const itensValidos = processado.resultado.itens.map((item) => ({
      ...item,
      fornecedor,
      cidade: item.cidade ?? estoquePadrao,
    }));
    const { descartados } = processado.resultado;
    const tipoLista = processado.tipoLista;

    const resultadoAplicacao = await aplicarListaFornecedor(admin, fornecedor, tipoLista, itensValidos, descartados.length);

    const resumo = resultadoAplicacao.bloqueado
      ? `⚠️ ${nomeFornecedor(fornecedor)} — lista recebida mas NÃO aplicada automaticamente (travas de segurança):\n${resultadoAplicacao.motivosBloqueio.map((m) => `• ${m}`).join("\n")}\nRevise manualmente antes de aplicar.`
      : (resultadoAplicacao.parcial
          ? `ℹ️ Lista PARCIAL (${itensValidos.length} item(ns), bem menos que a anterior): apliquei só o que ela traz e não removi nada do site.\n`
          : "") +
        montarResumoWhatsApp(fornecedor, tipoLista, resultadoAplicacao.plano, descartados) +
        (resultadoAplicacao.itensRetidos.length > 0
          ? `\n⚠️ ${resultadoAplicacao.itensRetidos.length} item(ns) com variação de preço suspeita NÃO atualizados automaticamente (resto da lista aplicado normalmente):\n${resultadoAplicacao.motivosRetencao.map((m) => `• ${m}`).join("\n")}\nRevise manualmente na tela de Importação.`
          : "") +
        (resultadoAplicacao.itensSemRegraPreco.length > 0
          ? `\n⚠️ ${resultadoAplicacao.itensSemRegraPreco.length} item(ns) lacrado(s) SEM regra de lucro — ficaram FORA da venda (sem preço), nada foi a preço de custo:\n${[...new Set(resultadoAplicacao.itensSemRegraPreco.map((i) => `${i.modeloCanonico} (${i.categoriaSlug})`))].slice(0, 15).map((m) => `• ${m}`).join("\n")}\nCadastre a regra em Estoque → Importação automática → Regras de lucro.`
          : "") +
        (resultadoAplicacao.itensSemCor.length > 0
          ? `\n⚠️ ${resultadoAplicacao.itensSemCor.length} item(ns) sem cor identificada subiram com cor "Não informada" (corrija a cor depois):\n${resultadoAplicacao.motivosSemCor.slice(0, 15).map((m) => `• ${m}`).join("\n")}\nDefina a cor no estoque ou adicione o emoji na tabela de cores.`
          : "");

    await admin.from("import_execucoes").insert({
      fonte_id: fonte.id,
      fornecedor,
      tipo_lista: tipoLista,
      mensagem_id_externo: body.idExterno,
      mensagem_bruta: body.conteudo,
      itens_extraidos: itensValidos,
      itens_descartados: descartados,
      diff: {
        entraram: resultadoAplicacao.plano.inserir,
        sairam: resultadoAplicacao.plano.desativar,
        precosMudaram: resultadoAplicacao.plano.atualizarPreco,
        precosRetidosRevisao: resultadoAplicacao.itensRetidos,
        semCorRevisao: resultadoAplicacao.itensSemCor,
      },
      aplicado: resultadoAplicacao.aplicado,
      travada_por_seguranca: resultadoAplicacao.bloqueado,
      motivo_trava: resultadoAplicacao.bloqueado
        ? resultadoAplicacao.motivosBloqueio.join(" | ")
        : resultadoAplicacao.parcial
          ? "Lista parcial: aplicada sem remover itens"
          : [...resultadoAplicacao.motivosRetencao, ...resultadoAplicacao.motivosSemCor].length > 0
          ? [...resultadoAplicacao.motivosRetencao, ...resultadoAplicacao.motivosSemCor].join(" | ")
          : null,
      snapshot_para_rollback: resultadoAplicacao.itensAtivosAnteriores,
      resumo_whatsapp: resumo,
    });

    // Só marca como processada agora que aplicou (ou bloqueou de forma
    // controlada) com sucesso — nada explodiu no meio.
    await marcarMensagemProcessada();

    // Avisa o DONO no WhatsApp pessoal dele — NUNCA responde no grupo do
    // fornecedor (o grupo não pode receber mensagem do sistema).
    await new WhatsAppWebProvider().enviarTexto(paraFormatoInternacionalBR(NUMERO_NOTIFICACAO), resumo);

    return NextResponse.json({ ok: true, classificacao: "lista", aplicado: resultadoAplicacao.aplicado, bloqueado: resultadoAplicacao.bloqueado });
  } catch (err) {
    return NextResponse.json(
      { ok: false, erro: err instanceof Error ? err.message : "Erro desconhecido" },
      { status: 500 }
    );
  }
}
