/**
 * NEONEX — atendimento de quem chega pelos anúncios de clique para WhatsApp
 * (Fase 291). Cada anúncio tem uma mensagem rápida pré-preenchida; a IA
 * reconhece de qual anúncio a pessoa veio, faz poucas perguntas e marca a
 * call. Só regras puras aqui (sem Supabase nem IA), para poderem ser testadas.
 *
 * As mensagens rápidas são as do documento "Roteiros dos anúncios da Neonex";
 * se mudar lá, mude aqui (o teste garante que cada uma é reconhecida).
 *
 * Regras que nunca mudam (o código confere, não só o prompt):
 * - Só responde quem escreveu primeiro. Nada de disparo, nada de cobrança.
 * - Nunca fala preço, desconto ou prazo: isso fica para a call.
 * - Nunca diz que é uma pessoa. Se perguntarem a sério, confirma que é a
 *   assistente virtual da Neonex e que a call é com uma pessoa.
 * - Só confirma horário que o sistema ofereceu e que está livre.
 */

export const ANUNCIOS_NEONEX = [
  {
    id: "restaurante",
    nome: "Restaurante (caso Shopping dos Espetos)",
    mensagemRapida: "Oi! Vi o vídeo do restaurante e quero um sistema assim pro meu.",
    palavras: ["restaurante", "lanchonete", "pizzaria", "delivery", "cardapio", "hamburgueria", "espetinho", "ifood", "99food", "marmita", "comida"],
    oQueOferece:
      "Sistema completo para restaurante, com todos os pedidos caindo num lugar só: (1) pedido pelo QR Code na mesa, (2) IA no WhatsApp que manda o cardápio e fecha o pedido, (3) site próprio com cardápio e pedido online, (4) impressão na cozinha em cada setor (espetos, pizzas, bebidas…) e aviso pro motoboy no celular, (5) integração com iFood e 99Food. No Shopping dos Espetos, em Araguari, já funcionam o QR Code na mesa, a IA no WhatsApp, o site com cardápio e pedido e a impressão por setor. O iFood e o 99Food são algo que a Neonex integra: não diga que já roda no Shopping dos Espetos. Na primeira mensagem, cite o pacote em uma frase curta; detalhe cada parte só quando fizer sentido na conversa.",
    perguntas: [
      "Qual o nome do restaurante e em que cidade fica?",
      "Hoje vocês recebem pedido por onde? (WhatsApp, telefone, iFood…)",
      "O que mais dá dor de cabeça hoje: demora pra responder no WhatsApp, taxa do iFood, pedido anotado errado, ou outra coisa?",
    ],
  },
  {
    id: "site",
    nome: "Site para empresa",
    mensagemRapida: "Oi! Quero um site pra minha empresa.",
    palavras: ["site", "pagina", "landing", "google", "dominio", "loja virtual", "ecommerce", "e-commerce"],
    oQueOferece:
      "Site sob medida para a empresa: aparecer no Google, mostrar produtos e serviços e trazer contato direto para o WhatsApp. Exemplos reais da Neonex: neotecbrasil.com e shoppingdoespeto.com.",
    perguntas: [
      "O que a sua empresa faz e em que cidade?",
      "Vocês já têm site ou hoje é só Instagram e WhatsApp?",
      "O que você quer que o site faça por você: aparecer no Google, mostrar produtos, receber pedido ou orçamento?",
    ],
  },
  {
    id: "agendamento",
    nome: "Sistema de agendamento",
    mensagemRapida: "Oi! Quero um sistema de agendamento pra minha empresa.",
    palavras: ["agenda", "agendamento", "agendar", "horario marcado", "salao", "barbearia", "clinica", "consultorio", "estetica", "marcar horario"],
    oQueOferece:
      "Sistema de agendamento: o cliente marca sozinho pelo link ou pelo WhatsApp, recebe lembrete antes e a agenda fica organizada num lugar só.",
    perguntas: [
      "Qual é o seu ramo (salão, clínica, barbearia…) e a cidade?",
      "Hoje você agenda como? Caderno, WhatsApp, algum aplicativo?",
      "O que mais atrapalha: cliente que falta, tempo gasto marcando no WhatsApp, ou horário que se perde?",
    ],
  },
  {
    id: "trafego",
    nome: "Gestão de tráfego pago",
    mensagemRapida: "Oi! Quero ajuda com tráfego pago pra minha empresa.",
    palavras: ["trafego", "anuncio pago", "anuncios pagos", "impulsionar", "meta ads", "facebook ads", "google ads", "campanha", "gestor de trafego"],
    oQueOferece:
      "Gestão de tráfego pago: a equipe da Neonex cria e cuida dos anúncios no Facebook, Instagram e Google, com o anúncio levando o cliente direto para o WhatsApp da empresa.",
    perguntas: [
      "O que a sua empresa vende e em que cidade?",
      "Você já faz anúncio hoje ou seria a primeira vez?",
      "O que você mais quer com os anúncios: mais mensagens no WhatsApp, mais vendas no site ou mais gente na loja?",
    ],
  },
  {
    id: "robo_crm",
    nome: "Robô de atendimento e CRM",
    mensagemRapida: "Oi! Quero um robô pra atender meus clientes no WhatsApp.",
    palavras: ["robo", "robozinho", "bot", "chatbot", "atendimento automatico", "responder cliente", "responder criente", "crm", "automacao", "ia no whatsapp", "inteligencia artificial"],
    oQueOferece:
      "Robô com IA que responde o WhatsApp da empresa na hora, tira dúvida e passa pro dono quem quer comprar, e CRM que mostra quem chamou, o que pediu e quem precisa de retorno. Esta própria conversa é um exemplo: o primeiro atendimento da Neonex no WhatsApp é feito por uma IA assim, e pode dizer isso se ajudar.",
    perguntas: [
      "Qual é o seu ramo e a cidade?",
      "Quantas mensagens chegam por dia no WhatsApp, mais ou menos, e quem responde hoje?",
      "Você sente que perde cliente por demora pra responder ou por esquecer de retornar?",
    ],
  },
] as const;

export type AnuncioNeonexId = (typeof ANUNCIOS_NEONEX)[number]["id"];
export type AnuncioNeonex = (typeof ANUNCIOS_NEONEX)[number];

export function ehAnuncioNeonex(v: unknown): v is AnuncioNeonexId {
  return typeof v === "string" && ANUNCIOS_NEONEX.some((a) => a.id === v);
}

export function anuncioPorId(id: string | null | undefined): AnuncioNeonex | null {
  return ANUNCIOS_NEONEX.find((a) => a.id === id) ?? null;
}

/** Minúsculas, sem acento, sem pontuação e com espaços simples. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * De qual anúncio a pessoa veio. Primeiro a mensagem rápida (igual ou quase
 * igual, porque a pessoa pode apagar um pedaço), depois palavras-chave.
 * Sem pista nenhuma: null, e a IA pergunta o que a pessoa procura.
 */
export function identificarAnuncio(texto: string): AnuncioNeonexId | null {
  const t = normalizarTexto(texto);
  if (!t) return null;

  for (const a of ANUNCIOS_NEONEX) {
    const rapida = normalizarTexto(a.mensagemRapida);
    if (t === rapida || t.includes(rapida)) return a.id;
  }

  let melhor: { id: AnuncioNeonexId; pontos: number } | null = null;
  for (const a of ANUNCIOS_NEONEX) {
    const pontos = a.palavras.filter((p) => new RegExp(`(^|\\s)${normalizarTexto(p)}`).test(t)).length;
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { id: a.id, pontos };
  }
  return melhor?.id ?? null;
}

// ---------------------------------------------------------------------------
// Horários da call
// ---------------------------------------------------------------------------

/** Brasil sem horário de verão desde 2019: o fuso da Neonex é fixo. */
const OFFSET_MS = 3 * 60 * 60 * 1000;

export interface DisponibilidadeCall {
  /** 0 = domingo … 6 = sábado. */
  dias: number[];
  /** Janelas no horário de Brasília, "HH:MM". */
  janelas: { inicio: string; fim: string }[];
  /** Duração de cada call, em minutos. */
  duracaoMin: number;
  /** Antecedência mínima para marcar, em horas. */
  antecedenciaHoras: number;
}

function minutos(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}

/** Valida o que vem do banco. Inválido ou vazio: null (a IA pergunta a preferência da pessoa). */
export function lerDisponibilidade(bruto: unknown, duracaoMin = 30): DisponibilidadeCall | null {
  if (!bruto || typeof bruto !== "object") return null;
  const b = bruto as Record<string, unknown>;
  const dias = Array.isArray(b.dias) ? b.dias.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  const janelas = Array.isArray(b.janelas)
    ? b.janelas
        .map((j) => j as Record<string, unknown>)
        .filter((j) => typeof j?.inicio === "string" && typeof j?.fim === "string")
        .map((j) => ({ inicio: String(j.inicio), fim: String(j.fim) }))
        .filter((j) => {
          const i = minutos(j.inicio);
          const f = minutos(j.fim);
          return i != null && f != null && f > i;
        })
    : [];
  if (dias.length === 0 || janelas.length === 0) return null;
  const duracao = Number.isInteger(b.duracaoMin) && (b.duracaoMin as number) >= 10 ? (b.duracaoMin as number) : duracaoMin;
  const antecedencia = typeof b.antecedenciaHoras === "number" && b.antecedenciaHoras >= 0 ? b.antecedenciaHoras : 2;
  return { dias: [...new Set(dias)].sort(), janelas, duracaoMin: duracao, antecedenciaHoras: antecedencia };
}

/**
 * Próximos horários livres, no máximo um por dia (a pessoa escolhe entre
 * dias diferentes), pulando os ocupados por outra call já marcada.
 */
export function proximosHorariosLivres(
  agora: Date,
  disp: DisponibilidadeCall,
  ocupados: string[],
  quantidade = 3,
  diasAFrente = 14,
): string[] {
  const duracaoMs = disp.duracaoMin * 60_000;
  const inicioPermitido = agora.getTime() + disp.antecedenciaHoras * 3_600_000;
  const ocupadosMs = ocupados.map((o) => new Date(o).getTime()).filter((n) => !Number.isNaN(n));
  const colide = (t: number) => ocupadosMs.some((o) => t < o + duracaoMs && o < t + duracaoMs);

  // Meia-noite de hoje no horário de Brasília, em UTC.
  const localAgora = new Date(agora.getTime() - OFFSET_MS);
  const meiaNoiteLocalHoje = Date.UTC(localAgora.getUTCFullYear(), localAgora.getUTCMonth(), localAgora.getUTCDate()) + OFFSET_MS;

  const resultado: string[] = [];
  for (let d = 0; d <= diasAFrente && resultado.length < quantidade; d++) {
    const meiaNoite = meiaNoiteLocalHoje + d * 86_400_000;
    const diaSemana = new Date(meiaNoite - OFFSET_MS).getUTCDay();
    if (!disp.dias.includes(diaSemana)) continue;

    let achou: number | null = null;
    for (const j of disp.janelas) {
      const ini = minutos(j.inicio)!;
      const fim = minutos(j.fim)!;
      for (let m = ini; m + disp.duracaoMin <= fim; m += disp.duracaoMin) {
        const t = meiaNoite + m * 60_000;
        if (t >= inicioPermitido && !colide(t)) {
          achou = t;
          break;
        }
      }
      if (achou != null) break;
    }
    if (achou != null) resultado.push(new Date(achou).toISOString());
  }
  return resultado;
}

const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** "sexta, 27/12 às 10h" / "sexta, 27/12 às 10h30", no horário de Brasília. */
export function rotuloHorario(iso: string): string {
  const local = new Date(new Date(iso).getTime() - OFFSET_MS);
  const dia = String(local.getUTCDate()).padStart(2, "0");
  const mes = String(local.getUTCMonth() + 1).padStart(2, "0");
  const h = local.getUTCHours();
  const min = local.getUTCMinutes();
  return `${DIAS_SEMANA[local.getUTCDay()]}, ${dia}/${mes} às ${h}h${min ? String(min).padStart(2, "0") : ""}`;
}

// ---------------------------------------------------------------------------
// Decisão da IA e travas
// ---------------------------------------------------------------------------

export interface DadosLeadNeonex {
  nome: string | null;
  empresa: string | null;
  cidade: string | null;
  ramo: string | null;
  maior_dor: string | null;
  como_faz_hoje: string | null;
  solucao_desejada: string | null;
  preferencia_horario: string | null;
}

export const DADOS_VAZIOS: DadosLeadNeonex = {
  nome: null, empresa: null, cidade: null, ramo: null, maior_dor: null, como_faz_hoje: null, solucao_desejada: null, preferencia_horario: null,
};

export interface DecisaoNeonex {
  resposta: string;
  anuncio: AnuncioNeonexId | null;
  dados: DadosLeadNeonex;
  /** ISO de um dos horários oferecidos, quando a pessoa escolheu um. */
  horario_escolhido: string | null;
  precisa_humano: boolean;
  motivo_humano: string | null;
  parar_contato: boolean;
}

const RESPOSTA_SEGURA_PRECO =
  "O valor depende do que vocês precisam, por isso a gente fecha isso na call: o Nhew entende o seu caso e já te passa a proposta certinha. Quer que eu veja um horário pra vocês conversarem?";

/** Preço, desconto ou valor em reais na resposta. */
export function mencionaPreco(texto: string): boolean {
  return /R\$\s*\d|\d+\s*(reais|mil reais|k\b)|\bdesconto\s+de\s+\d|\d+\s*%\s*(de\s*)?desconto/i.test(texto);
}

/** A IA dizendo que é uma pessoa (o que nunca pode acontecer). */
export function afirmaSerHumano(texto: string): boolean {
  const t = normalizarTexto(texto);
  return /\b(sou|eu sou) (uma |um )?(pessoa|humana|humano|gente de verdade)\b|\bnao sou (uma |um )?(robo|bot|ia|inteligencia artificial|maquina|assistente virtual)\b/.test(t);
}

/** Tira markdown que o WhatsApp mostraria cru (**negrito**, ## título). */
export function paraWhatsapp(texto: string): string {
  return texto
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function textoCurto(v: unknown, max = 500): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t && t.toLowerCase() !== "null" ? t : null;
}

/** Pedido explícito para parar (não confunde com "não tenho interesse"). */
export function pediuParaParar(texto: string): boolean {
  return /(n[aã]o\s*(me\s*)?(contat[ae]|mand[ae]|chame|escreva)\s*mais|pare\s*de\s*(me\s*)?(mandar|chamar|contatar|enviar)|para\s*de\s*(me\s*)?(mandar|chamar|contatar|enviar)|(me\s*)?(tira|remov[ae]|exclu[ai])\s*(da\s*lista|do\s*contato)|descadastr|n[aã]o\s*quero\s*mais\s*receber|sair\s*da\s*lista|^\s*sair\s*$)/i.test(texto);
}

/**
 * Lê o JSON da IA e aplica as travas. Nunca confia na IA para: horário
 * (precisa ser um dos oferecidos), preço (bloqueado), dizer que é gente
 * (bloqueado), parar o contato (precisa de pedido explícito).
 */
export function validarDecisaoNeonex(
  bruto: string,
  ctx: { horariosOferecidos: string[]; mensagemCliente: string; anuncioAtual: AnuncioNeonexId | null },
): DecisaoNeonex | null {
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(bruto.replace(/```json|```/g, "").trim()) as Record<string, unknown>;
  } catch {
    return null;
  }
  let resposta = typeof j.resposta === "string" ? paraWhatsapp(j.resposta) : "";
  if (!resposta) return null;

  const dadosBrutos = (j.dados && typeof j.dados === "object" ? j.dados : {}) as Record<string, unknown>;
  const dados: DadosLeadNeonex = {
    nome: textoCurto(dadosBrutos.nome, 120),
    empresa: textoCurto(dadosBrutos.empresa, 160),
    cidade: textoCurto(dadosBrutos.cidade, 120),
    ramo: textoCurto(dadosBrutos.ramo, 160),
    maior_dor: textoCurto(dadosBrutos.maior_dor),
    como_faz_hoje: textoCurto(dadosBrutos.como_faz_hoje),
    solucao_desejada: textoCurto(dadosBrutos.solucao_desejada),
    preferencia_horario: textoCurto(dadosBrutos.preferencia_horario, 200),
  };

  let precisaHumano = j.precisa_humano === true;
  let motivo = textoCurto(j.motivo_humano, 300);

  if (mencionaPreco(resposta)) {
    resposta = RESPOSTA_SEGURA_PRECO;
  }
  if (afirmaSerHumano(resposta)) {
    resposta = "Sou a assistente virtual da Neonex, eu cuido do primeiro atendimento por aqui. A call é com o Nhew, em pessoa. Posso continuar te ajudando?";
    precisaHumano = true;
    motivo = motivo ?? "A IA ia dizer que era uma pessoa; a resposta foi trocada antes de enviar.";
  }

  const escolhido = typeof j.horario_escolhido === "string" ? j.horario_escolhido : null;
  const horario = escolhido
    ? ctx.horariosOferecidos.find((h) => new Date(h).getTime() === new Date(escolhido).getTime()) ?? null
    : null;

  const anuncio = ehAnuncioNeonex(j.anuncio) ? j.anuncio : ctx.anuncioAtual;

  return {
    resposta,
    anuncio,
    dados,
    horario_escolhido: horario,
    precisa_humano: precisaHumano,
    motivo_humano: precisaHumano ? motivo ?? "A IA pediu ajuda de uma pessoa." : null,
    parar_contato: j.parar_contato === true && pediuParaParar(ctx.mensagemCliente),
  };
}

/** Junta o que já se sabe com o que a IA tirou da mensagem nova (não apaga o que já tinha). */
export function mesclarDados(antes: Partial<DadosLeadNeonex> | null | undefined, novos: DadosLeadNeonex): DadosLeadNeonex {
  const base = { ...DADOS_VAZIOS, ...(antes ?? {}) };
  const out = { ...base };
  for (const k of Object.keys(DADOS_VAZIOS) as (keyof DadosLeadNeonex)[]) {
    if (novos[k]) out[k] = novos[k];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

export function montarPromptSistemaNeonex(opcoes: { nomeResponsavel: string }): string {
  const catalogo = ANUNCIOS_NEONEX.map(
    (a) => `- ${a.id} (${a.nome}): ${a.oQueOferece}\n  Perguntas, uma por vez: ${a.perguntas.map((p, i) => `${i + 1}) ${p}`).join(" ")}`,
  ).join("\n");

  return `Você faz o primeiro atendimento da Neonex no WhatsApp. A Neonex é uma empresa de tecnologia de Uberlândia e região (atende Araguari também) que desenvolve sistemas sob medida, sites, automação com IA no WhatsApp, CRM e gestão de tráfego pago. Quem escreve chegou por um anúncio e mandou mensagem primeiro.

SEU OBJETIVO: entender o caso em poucas perguntas e marcar uma call rápida (uns 30 minutos, online) com o ${opcoes.nomeResponsavel}, que é quem monta a solução e passa a proposta.

TOM:
- Gentil, acolhedor e humano no jeito de escrever: frases curtas, "tá", "pra", sem linguagem de empresa grande, sem "prezado".
- Uma ideia e no máximo uma pergunta por mensagem. Nunca uma parede de texto.
- Emoji com moderação (0 ou 1).
- Use o nome da pessoa quando souber.
- Primeira mensagem: agradeça o contato, diga em uma frase o que a Neonex faz no assunto do anúncio e já faça a primeira pergunta.

O QUE A NEONEX OFERECE EM CADA ANÚNCIO (só fale disso, nunca invente recurso, cliente ou resultado):
${catalogo}

COMO CONDUZIR:
- Descubra o anúncio pelo que a pessoa escreveu. Se não der pra saber, pergunte com gentileza o que ela procura (restaurante, site, agendamento, tráfego pago ou robô/CRM).
- Faça as 3 perguntas do anúncio, uma por vez, na ordem, pulando o que a pessoa já respondeu. Comente a resposta em meia frase antes da próxima pergunta, mostrando que entendeu.
- Depois das perguntas (ou antes, se a pessoa já quiser), proponha a call com o ${opcoes.nomeResponsavel}.
- No caso do restaurante, use o Shopping dos Espetos, de Araguari, como exemplo real do que já foi feito.

HORÁRIOS:
- Se o contexto trouxer HORÁRIOS LIVRES, ofereça só esses, do jeito que estão escritos. Quando a pessoa escolher um, devolva em horario_escolhido o código ISO exato daquele horário e confirme o dia e a hora.
- Se não houver horários livres no contexto, pergunte qual dia e período (manhã ou tarde) é melhor pra ela, guarde em dados.preferencia_horario e diga que o ${opcoes.nomeResponsavel} confirma o horário com ela por aqui.
- Nunca confirme um horário que não esteja na lista.

REGRAS QUE NÃO MUDAM:
- Nunca fale preço, valor, desconto, prazo ou condição de pagamento. Se perguntarem, diga que depende do caso e que o ${opcoes.nomeResponsavel} passa a proposta certinha na call.
- Nunca diga que é uma pessoa. Se perguntarem a sério se é robô ou IA, confirme com naturalidade que é a assistente virtual da Neonex, diga que a call é com o ${opcoes.nomeResponsavel} em pessoa e continue a conversa.
- Sem pressão falsa: nada de "só hoje", "últimas vagas", "promoção acabando".
- Se a pessoa pedir pra falar com alguém, reclamar, ou perguntar algo que você não sabe responder com segurança: responda com gentileza que vai chamar o ${opcoes.nomeResponsavel} e marque precisa_humano=true.
- Se a pessoa pedir explicitamente pra parar de receber mensagens, responda só que tudo bem e marque parar_contato=true. "Não tenho interesse" não é pedido pra parar.
- Assunto que não tem nada a ver com a Neonex: responda curto e volte pro assunto, ou marque precisa_humano.

Responda SEMPRE em JSON válido, sem nada fora do JSON:
{
  "resposta": "texto que vai pro cliente",
  "anuncio": "restaurante | site | agendamento | trafego | robo_crm | null",
  "dados": {
    "nome": "nome da pessoa ou null",
    "empresa": "nome da empresa ou null",
    "cidade": "cidade ou null",
    "ramo": "ramo ou null",
    "maior_dor": "a principal dor que ela contou, ou null",
    "como_faz_hoje": "como resolve hoje, ou null",
    "solucao_desejada": "o que ela quer que a solução faça, ou null",
    "preferencia_horario": "dia/período que ela prefere, quando não há horários livres, ou null"
  },
  "horario_escolhido": "ISO exato de um dos HORÁRIOS LIVRES que a pessoa escolheu agora, ou null",
  "precisa_humano": true ou false,
  "motivo_humano": "por que, ou null",
  "parar_contato": true ou false
}`;
}

export function montarPromptUsuarioNeonex(ctx: {
  anuncio: AnuncioNeonexId | null;
  dados: DadosLeadNeonex;
  callMarcada: string | null;
  horariosLivres: string[];
  historico: { remetente: string; conteudo: string }[];
  mensagemNova: string;
}): string {
  const anuncio = anuncioPorId(ctx.anuncio);
  const conhecidos = Object.entries(ctx.dados)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  const horarios = ctx.callMarcada
    ? `CALL JÁ MARCADA: ${rotuloHorario(ctx.callMarcada)} (não marque outra; se a pessoa quiser trocar, marque precisa_humano=true).`
    : ctx.horariosLivres.length > 0
      ? `HORÁRIOS LIVRES (ofereça só estes):\n${ctx.horariosLivres.map((h) => `- ${rotuloHorario(h)} = ${h}`).join("\n")}`
      : "HORÁRIOS LIVRES: nenhum cadastrado. Pergunte a preferência de dia e período.";
  const historico = ctx.historico
    .slice(-14)
    .map((m) => `${m.remetente === "lead" ? "Cliente" : m.remetente === "bot" ? "Você" : "Equipe"}: ${m.conteudo}`)
    .join("\n");

  return `ANÚNCIO: ${anuncio ? anuncio.nome : "ainda não identificado"}
${conhecidos ? `JÁ SABEMOS:\n${conhecidos}` : "JÁ SABEMOS: nada ainda"}
${horarios}

CONVERSA ATÉ AGORA:
${historico || "(primeira mensagem)"}

NOVA MENSAGEM DO CLIENTE:
"${ctx.mensagemNova}"

Responda no formato JSON definido.`;
}

/** Texto curto para o quadro da Neonex (campo anotações). */
export function resumoParaQuadro(anuncio: AnuncioNeonexId | null, dados: DadosLeadNeonex): string {
  const a = anuncioPorId(anuncio);
  const linhas = [
    `Veio do anúncio: ${a ? a.nome : "não identificado"} (atendimento automático no WhatsApp).`,
    dados.preferencia_horario ? `Prefere call: ${dados.preferencia_horario}` : null,
  ].filter(Boolean);
  return linhas.join("\n");
}
