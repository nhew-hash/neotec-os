import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { processarMensagemFornecedor } from "./orquestrador";
import { aplicarListaFornecedor } from "./aplicacao.service";
import { montarResumoWhatsApp, nomeFornecedor } from "./resumo";
import { WhatsAppWebProvider } from "@/services/whatsapp/providers/whatsapp-web.provider";
import { paraFormatoInternacionalBR } from "@/utils/telefone";
import type { Fornecedor } from "./classificador";

type Admin = SupabaseClient;

export interface CorpoMensagemGrupo {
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


export interface ResultadoMensagemGrupo {
  ok: boolean;
  /** lista_aplicada | lista_travada | tipo_desconhecido | ignorada | sem_texto | ja_processada | autor_nao_permitido | fonte_inativa | grupo_nao_configurado | erro */
  resultado: string;
  detalhe?: string;
  execucaoId?: string | null;
}

/** Lista que pode vir como foto/documento com o texto na legenda; só não tem texto quando vem vazia, com o marcador "[imagem]" ou é áudio. */
export function mensagemSemTexto(body: Pick<CorpoMensagemGrupo, "tipo" | "conteudo">): boolean {
  const c = body.conteudo?.trim() ?? "";
  return !c || /^\[\w+\]$/.test(c) || body.tipo === "audio";
}

async function registrarRecebida(admin: Admin, fonteId: string, body: CorpoMensagemGrupo): Promise<string | null> {
  // Retentativa do Bridge (mesma mensagem, mesmo texto) reaproveita o registro.
  const { data: existente } = await admin.from("import_mensagens_recebidas").select("id").eq("id_externo", body.idExterno).eq("conteudo", body.conteudo ?? "").order("recebida_em", { ascending: false }).limit(1).maybeSingle();
  if (existente) return existente.id;
  const { data } = await admin.from("import_mensagens_recebidas").insert({
    fonte_id: fonteId,
    grupo_id: body.grupoId,
    id_externo: body.idExterno,
    autor: body.autor,
    tipo: body.tipo,
    conteudo: body.conteudo,
  }).select("id").maybeSingle();
  return data?.id ?? null;
}

async function atualizarRegistro(admin: Admin, registroId: string | null, r: ResultadoMensagemGrupo): Promise<void> {
  if (!registroId) return;
  await admin.from("import_mensagens_recebidas").update({
    resultado: r.resultado,
    detalhe: r.detalhe ?? null,
    execucao_id: r.execucaoId ?? null,
    atualizada_em: new Date().toISOString(),
  }).eq("id", registroId);
}

/**
 * Processa uma mensagem de grupo de fornecedor (vinda do Bridge ou
 * reprocessada/colada pela tela de Importação). `forcar` ignora a trava de
 * "já processada"; `registroId` reaproveita o registro existente.
 */
export async function processarMensagemGrupo(
  admin: Admin,
  body: CorpoMensagemGrupo,
  opcoes: { forcar?: boolean; registroId?: string | null } = {},
): Promise<ResultadoMensagemGrupo> {
  let registroId: string | null = opcoes.registroId ?? null;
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
      return { ok: true, resultado: "grupo_nao_configurado" };
    }

    const formato = formatoDaFonte(fonte);
    if (!fonte.ativo || fonte.fornecedor === "desconhecido" || !formato) {
      return { ok: true, resultado: "fonte_inativa" };
    }

    // A partir daqui é grupo de fornecedor ativo: TODA mensagem fica
    // registrada (texto + o que aconteceu), pra nada sumir em silêncio e
    // dar pra reprocessar pela tela de Importação.
    registroId = opcoes.registroId ?? (await registrarRecebida(admin, fonte.id, body));
    const fim = async (r: ResultadoMensagemGrupo): Promise<ResultadoMensagemGrupo> => {
      await atualizarRegistro(admin, registroId, r);
      return r;
    };

    if (!opcoes.forcar && fonte.autores_permitidos?.length && !fonte.autores_permitidos.includes(body.autor)) {
      return fim({ ok: true, resultado: "autor_nao_permitido", detalhe: `Autor ${body.autor} não está na lista de autores permitidos da fonte.` });
    }

    // Lista pode vir como foto/documento com o texto na LEGENDA (o Bridge já
    // manda a legenda em `conteudo`). Só não tem texto quando o conteúdo é o
    // marcador "[imagem]"/"[documento]" ou vazio; áudio nunca é lista.
    if (mensagemSemTexto(body)) {
      return fim({ ok: true, resultado: "sem_texto", detalhe: `Mensagem do tipo ${body.tipo} sem texto/legenda.` });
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
    if (jaProcessada && !opcoes.forcar) {
      return fim({ ok: true, resultado: "ja_processada", detalhe: "Essa mesma mensagem (mesmo texto) já tinha sido processada." });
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
      const { data: execucao } = await admin.from("import_execucoes").insert({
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
      return fim({ ok: true, resultado: "tipo_desconhecido", detalhe: processado.motivoIncerteza ?? "Tipo de lista não identificado" });
    }

    if (processado.classificacao !== "lista" || !processado.resultado || !processado.tipoLista) {
      // "ignorar" (comentário solto no grupo) — não é lista, não faz nada,
      // não precisa responder. Sem escrita arriscada, pode marcar direto.
      await marcarMensagemProcessada();
      return fim({ ok: true, resultado: "ignorada", detalhe: "Não parece lista (menos de 2 linhas com preço)." });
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

    const { data: execucao } = await admin.from("import_execucoes").insert({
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
    }).select("id").maybeSingle();

    // Só marca como processada agora que aplicou (ou bloqueou de forma
    // controlada) com sucesso — nada explodiu no meio.
    await marcarMensagemProcessada();

    // Avisa o DONO no WhatsApp pessoal dele — NUNCA responde no grupo do
    // fornecedor (o grupo não pode receber mensagem do sistema).
    await new WhatsAppWebProvider().enviarTexto(paraFormatoInternacionalBR(NUMERO_NOTIFICACAO), resumo);

    return fim({
      ok: true,
      resultado: resultadoAplicacao.bloqueado ? "lista_travada" : "lista_aplicada",
      detalhe: `${tipoLista} · ${itensValidos.length} item(ns)${descartados.length ? ` · ${descartados.length} descartado(s)` : ""}`,
      execucaoId: execucao?.id ?? null,
    });
  } catch (err) {
    const r: ResultadoMensagemGrupo = { ok: false, resultado: "erro", detalhe: err instanceof Error ? err.message : "Erro desconhecido" };
    await atualizarRegistro(admin, registroId, r).catch(() => undefined);
    return r;
  }
}
