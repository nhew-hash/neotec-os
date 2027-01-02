/**
 * Tipos que espelham o schema Fase 1 do Neotec OS no Supabase.
 * Mantidos manualmente por enquanto — quando o projeto Supabase estiver
 * com a CLI configurada, o ideal é substituir este arquivo por tipos
 * gerados automaticamente (`supabase gen types typescript`), sem mudar
 * os nomes exportados abaixo para não quebrar os imports existentes.
 */

export type CargoUsuario = "admin" | "gerente" | "vendedor" | "tecnico" | "caixa" | "vendedor_prostec" | "investidor" | "indicador";
export type StatusUsuario = "ativo" | "inativo";

export type OrigemCliente =
  | "instagram"
  | "google"
  | "indicacao"
  | "loja_fisica"
  | "shopify"
  | "outros";

export type NivelCliente = "normal" | "vip";

export type TemperaturaLead = "quente" | "morno" | "frio";

export type StatusAparelho =
  | "recebido"
  | "teste"
  | "aprovado"
  | "disponivel"
  | "reservado"
  | "vendido";

export type StatusOrcamento =
  | "criado"
  | "enviado"
  | "visualizado"
  | "aprovado"
  | "recusado"
  | "expirado";

export type StatusVenda = "concluida" | "cancelada" | "estornada";

export interface Usuario {
  id: string;
  loja_id: string;
  nome: string;
  email: string;
  telefone: string | null;
  cargo: CargoUsuario;
  status: StatusUsuario;
  data_criacao: string;
  ultimo_acesso: string | null;
  updated_at: string;
}

export interface Cliente {
  id: string;
  loja_id: string;
  nome: string;
  whatsapp: string;
  cpf: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  apple_id: string | null;
  aceita_marketing: boolean;
  data_nascimento: string | null;
  observacoes: string | null;
  origem: OrigemCliente | null;
  nivel: NivelCliente;
  temperatura: TemperaturaLead;
  portal_user_id: string | null;
  senha_provisoria: boolean;
  data_cadastro: string;
  updated_at: string;
}

/**
 * Tabela real, existe desde a Fase 1 — usada na aba "Conversas" do
 * Cliente 360°. NÃO é a mesma coisa que WhatsappConversa (Fase 9, o
 * sistema de mensagens de verdade) nem que clientes.temperatura (Fase
 * 28, IA de Atendimento) — são três conceitos parecidos de nome, mas
 * genuinamente diferentes, em tabelas diferentes.
 */
export interface Conversa {
  id: string;
  loja_id: string;
  cliente_id: string;
  responsavel_id: string | null;
  canal: "whatsapp" | "outro";
  status: "aberta" | "resolvida" | "perdida";
  temperatura: TemperaturaLead;
  produto_interesse: string | null;
  data_inicio: string;
  updated_at: string;
}

export interface Loja {
  id: string;
  nome: string;
  endereco: string | null;
  ativo: boolean;
  created_at: string;
}

export type TipoEventoTimeline =
  | "venda"
  | "orcamento"
  | "ordem_servico"
  | "cashback"
  | "garantia"
  | "retorno"
  | "cliente_criado";

export interface TimelineEvento {
  id: string;
  loja_id: string;
  cliente_id: string;
  tipo_evento: TipoEventoTimeline;
  titulo: string;
  descricao: string | null;
  referencia_tabela: string;
  referencia_id: string;
  usuario_id: string | null;
  data: string;
}
export type TipoFoto = "aparelho" | "os" | "cliente";

export interface Foto {
  id: string;
  tipo: TipoFoto;
  referencia_id: string;
  url: string;
  data_upload: string;
}

export interface Retorno {
  id: string;
  cliente_id: string;
  usuario_id: string;
  data_retorno: string;
  motivo: string;
  observacao: string | null;
  status: "pendente" | "concluido" | "cancelado";
  created_at: string;
  updated_at: string;
}

export interface Produto {
  id: string;
  loja_id: string;
  categoria: string; // livre — cresce sozinha conforme a IA identifica categorias novas (JBL, videogame, etc), nunca mais lista fixa
  marca: string | null;
  modelo: string | null;
  nome: string;
  descricao: string | null;
  preco_venda: number | null;
  custo: number | null;
  estoque_minimo: number;
  status: "ativo" | "inativo";
  visivel_loja: boolean;
  slug: string | null;
  descricao_loja: string | null;
  preco_antigo: number | null;
  preco_liquido_desejado: number | null;
  selos_manuais: string[];
  fotos: string[];
  mostrar_trade_in: boolean;
  retirar_em: string | null;
  /** Fase 256 — liga a página de alta conversão ("Produto Quente") nessa mesma URL. */
  produto_quente: boolean;
  /** Fase 256 — link de referência (ex: Mercado Livre), uso interno pra IA gerar o conteúdo da página quente. Nunca exposto na vitrine pública. */
  produto_quente_link_ml: string | null;
  /** Fase 256 — conteúdo comercial gerado por IA pra página quente (headline, benefícios, FAQ etc). Ver `ConteudoProdutoQuente` em src/services/ia/produto-quente-ia.service.ts. */
  produto_quente_conteudo: Record<string, unknown> | null;
  /** Fase 256 — vídeo opcional (YouTube ou .mp4 direto) exibido na página Produto Quente. */
  produto_quente_video_url: string | null;
  created_at: string;
  updated_at: string;
}

export type OrigemEntradaAparelho =
  | "fornecedor" | "cliente" | "troca" | "compra"
  | "consignacao" | "investidor" | "marketplace" | "leilao";

export interface Aparelho {
  id: string;
  loja_id: string;
  produto_id: string;
  imei: string;
  numero_serie: string | null;
  cor: string | null;
  memoria: string | null;
  bateria: number | null;
  condicao: "novo" | "seminovo" | "usado";
  custo: number;
  preco_venda: number | null;
  preco_minimo: number | null;
  preco_sugerido: number | null;
  fornecedor: string | null;
  origem_entrada: OrigemEntradaAparelho;
  investidor_id: string | null;
  consignacao_id: string | null;
  status: StatusAparelho;
  cliente_origem_id: string | null;
  pecas_substituidas: string[];
  observacoes: string | null;
  preco_antigo: number | null;
  tela_original: boolean | null;
  face_id_ok: boolean | null;
  true_tone_ok: boolean | null;
  video_url: string | null;
  disponivel_loja_virtual: boolean;
  preco_liquido_desejado: number | null;
  fotos: string[];
  mostrar_trade_in: boolean;
  retirar_em: string | null;
  localizacao_estoque: "loja_fisica" | "fornecedor";
  data_entrada: string;
  updated_at: string;
}

export interface Venda {
  id: string;
  loja_id: string;
  cliente_id: string | null;
  usuario_id: string;
  orcamento_id: string | null;
  valor_total: number;
  desconto: number;
  lucro: number | null;
  forma_pagamento: string;
  status: StatusVenda;
  checklist_aparelho_conferido: boolean;
  checklist_acessorios_recebidos: boolean;
  checklist_garantia_entregue: boolean;
  checklist_cliente_confirmou: boolean;
  indicador_id: string | null;
  garantia_dias: number | null;
  cashback_utilizado: number;
  cashback_concedido: number;
  data_venda: string;
  updated_at: string;
}

export interface VendaItem {
  id: string;
  venda_id: string;
  produto_id: string | null;
  aparelho_id: string | null;
  quantidade: number;
  valor: number;
  custo: number;
}

export interface Orcamento {
  id: string;
  cliente_id: string;
  usuario_id: string;
  valor: number;
  forma_pagamento: string | null;
  garantia_dias: number | null;
  validade: string | null;
  status: StatusOrcamento;
  data_criacao: string;
  updated_at: string;
}

export interface OrcamentoItem {
  id: string;
  orcamento_id: string;
  produto_id: string | null;
  aparelho_id: string | null;
  quantidade: number;
  valor: number;
}

export interface TesteAparelho {
  id: string;
  aparelho_id: string;
  face_id: boolean | null;
  camera: boolean | null;
  tela: boolean | null;
  som: boolean | null;
  microfone: boolean | null;
  wifi: boolean | null;
  bluetooth: boolean | null;
  carregamento: boolean | null;
  observacoes: string | null;
  responsavel_id: string | null;
  data_teste: string;
}

// ---- Fase 2: Assistência, Financeiro, Cashback, Garantias ----

export type StatusOS =
  | "recebido"
  | "diagnostico"
  | "orcamento"
  | "aguardando_aprovacao"
  | "em_reparo"
  | "teste"
  | "pronto"
  | "entregue"
  | "atendimento_encerrado";

export interface OrdemServico {
  id: string;
  loja_id: string;
  cliente_id: string;
  aparelho_id: string | null;
  aparelho_descricao: string | null;
  diagnostico_inicial: string | null;
  tecnico_id: string | null;
  numero_os: string;
  defeito: string;
  diagnostico: string | null;
  valor: number | null;
  status: StatusOS;
  garantia_dias: number | null;
  prazo: string | null;
  urgente: boolean;
  indicador_id: string | null;
  origem_cliente: "indicacao" | "porta_de_loja" | "instagram" | "anuncio" | "cliente_antigo" | null;
  forma_pagamento: string | null;
  valor_cobrado: number | null;
  convertido_de_card_id: string | null;
  gerou_card_venda_id: string | null;
  data_entrada: string;
  data_saida: string | null;
  updated_at: string;
}

export type TipoChecklistOS = "recebimento" | "entrega";

export interface ChecklistOS {
  id: string;
  os_id: string;
  tipo: TipoChecklistOS;
  liga: boolean | null;
  molhado: boolean | null;
  arranhado: boolean | null;
  tela: boolean | null;
  face_id: boolean | null;
  touch: boolean | null;
  botoes: boolean | null;
  cameras: boolean | null;
  biometria: boolean | null;
  senha_informada: boolean | null;
  senha_valor: string | null;
  senha_tipo: "numerica" | "desenho" | null;
  observacoes: string | null;
  responsavel_id: string | null;
  data_checklist: string;
}

export interface PecaOS {
  id: string;
  os_id: string;
  produto_id: string;
  quantidade: number;
  custo: number;
}

export type TipoFinanceiro = "entrada" | "saida";
export type OrigemFinanceiro = "venda" | "os" | "cashback" | "compra_fornecedor" | "despesa" | "outro";

export interface LancamentoFinanceiro {
  id: string;
  loja_id: string;
  tipo: TipoFinanceiro;
  categoria: string;
  valor: number;
  descricao: string | null;
  origem_tipo: OrigemFinanceiro;
  origem_id: string | null;
  usuario_id: string | null;
  data: string;
}

export type TipoCashback = "credito" | "debito";

export interface Cashback {
  id: string;
  cliente_id: string;
  tipo: TipoCashback;
  valor: number;
  origem: string | null;
  validade: string | null;
  data: string;
}

export type TipoGarantia = "produto" | "servico";

export interface Garantia {
  id: string;
  cliente_id: string;
  aparelho_id: string | null;
  venda_id: string | null;
  os_id: string | null;
  tipo: TipoGarantia;
  inicio: string;
  fim: string;
  observacao: string | null;
}

// ---- Fase 7: Investidores e Consignação ----

export type TipoMovimentoInvestidor = "aporte" | "saque" | "retorno" | "reinvestimento";

export interface Investidor {
  id: string;
  loja_id: string;
  nome: string;
  telefone: string | null;
  observacoes: string | null;
  ativo: boolean;
  /** Fase 289: token do link aberto; null = desligado. */
  link_token?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvestidorMovimento {
  id: string;
  investidor_id: string;
  tipo: TipoMovimentoInvestidor;
  valor: number;
  observacao: string | null;
  usuario_id: string | null;
  data: string;
}

export interface InvestidorResumo {
  investidor_id: string;
  nome: string;
  capital_investido: number;
  total_sacado: number;
  capital_aplicado: number;
  lucro: number;
  capital_livre: number;
  rentabilidade_pct: number;
  // Fase 287
  total_retornos: number;
  total_reinvestido: number;
  capital_atual: number;
  qtd_vendas: number;
  lucro_vendas: number;
}

export interface InvestidorVenda {
  id: string;
  investidor_id: string;
  data: string;
  aparelho: string;
  valor_compra: number | null;
  valor_venda: number | null;
  lucro_investidor: number;
  simulada: boolean;
  /** Fase 288: vendido = venda feita; em_estoque = telefone dele ainda na loja. */
  status: "vendido" | "em_estoque";
  observacao: string | null;
  usuario_id: string | null;
  created_at: string;
}

export type StatusConsignacao = "aguardando" | "vendido" | "devolvido";

export interface Consignacao {
  id: string;
  loja_id: string;
  cliente_id: string;
  aparelho_id: string | null;
  valor_combinado: number;
  prazo: string | null;
  status: StatusConsignacao;
  created_at: string;
  updated_at: string;
}

// ---- Fase 9: CRM configurável e Central de Comunicação ----

export interface CrmEtapa {
  id: string;
  loja_id: string;
  nome: string;
  ordem: number;
  cor: string;
  ativa: boolean;
  /** Fase 176 — "venda" ou "assistencia". */
  tipo?: string;
  /** Fase 180 — card parado aqui por mais dias que isto gera alerta. Null = nunca. */
  dias_para_alerta?: number | null;
  created_at: string;
}

export interface CrmTag {
  id: string;
  loja_id: string;
  nome: string;
  cor: string;
  created_at: string;
}

export type StatusRecuperacaoLead = "ativo" | "sem_retorno" | "recuperado";

export interface CrmCard {
  id: string;
  loja_id: string;
  cliente_id: string;
  etapa_id: string;
  titulo: string;
  valor_estimado: number | null;
  responsavel_id: string | null;
  origem: OrigemCliente | null;
  entrou_etapa_em: string;
  score: number;
  objecao: string | null;
  resumo_ia: string | null;
  proxima_acao: string | null;
  status_recuperacao: StatusRecuperacaoLead;
  sequencia_followup: number;
  ultima_resposta_cliente_em: string | null;
  perdido: boolean;
  motivo_perda: string | null;
  convertido_em_os_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmScoreEvento {
  id: string;
  card_id: string;
  motivo: string;
  pontos: number;
  created_at: string;
}

export type StatusFollowup = "pendente" | "concluido" | "cancelado";

export interface CrmFollowup {
  id: string;
  card_id: string | null;
  cliente_id: string | null;
  usuario_id: string | null;
  data_agendada: string;
  motivo: string;
  status: StatusFollowup;
  created_at: string;
}

export type StatusConversaWhatsapp = "aberta" | "aguardando_cliente" | "resolvida" | "perdida";
export type DirecaoMensagem = "entrada" | "saida";
export type TipoMensagemWhatsapp = "texto" | "imagem" | "documento" | "audio" | "template";
export type StatusEntregaMensagem = "enviando" | "enviado" | "entregue" | "lido" | "erro";
export type StatusAprovacaoTemplate = "rascunho" | "em_analise" | "aprovado" | "rejeitado";

export interface WhatsappConversa {
  id: string;
  loja_id: string;
  cliente_id: string | null;
  card_id: string | null;
  telefone: string;
  jid_envio: string | null;
  ia_pausada: boolean;
  status: StatusConversaWhatsapp;
  responsavel_id: string | null;
  nao_lidas: number;
  ultima_mensagem_em: string | null;
  primeira_resposta_em: string | null;
  /** Fase 264 — cliente pediu para não ser contatado (opcional até a migration ser aplicada). */
  nao_contatar?: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsappMensagem {
  id: string;
  conversa_id: string;
  direcao: DirecaoMensagem;
  tipo: TipoMensagemWhatsapp;
  conteudo: string | null;
  url_midia: string | null;
  template_id: string | null;
  status_entrega: StatusEntregaMensagem;
  whatsapp_message_id: string | null;
  enviado_por: string | null;
  enviado_por_ia: boolean;
  lida_em: string | null;
  criado_em: string;
  /** Resposta citando outra mensagem: resumo do texto citado e o id dela no WhatsApp. */
  citacao_texto?: string | null;
  citacao_whatsapp_id?: string | null;
}

export interface WhatsappTemplate {
  id: string;
  loja_id: string;
  nome: string;
  categoria: string;
  idioma: string;
  corpo: string;
  variaveis: string[];
  status_aprovacao: StatusAprovacaoTemplate;
  meta_template_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsappLog {
  id: string;
  loja_id: string;
  direcao: DirecaoMensagem;
  evento: string;
  payload: Record<string, unknown>;
  sucesso: boolean;
  erro: string | null;
  criado_em: string;
}

// ---- Fase 22: Multi-provider WhatsApp ----

export type WhatsappProviderTipo = "meta_cloud" | "whatsapp_web";
export type StatusConexaoWhatsapp = "desconectado" | "conectando" | "aguardando_qr" | "conectado" | "erro";

export interface IntegracaoWhatsapp {
  id: string;
  loja_id: string;
  provider: WhatsappProviderTipo;
  status: StatusConexaoWhatsapp;
  numero: string | null;
  session_id: string | null;
  qr_code: string | null;
  mensagens_hoje: number;
  ultima_conexao: string | null;
  ultimo_erro: string | null;
  created_at: string;
  updated_at: string;
}

// ---- Fase 26: Infraestrutura central de IA ----

export type IAProviderTipo = "openai" | "anthropic" | "gemini" | "local";

export interface ConfiguracaoIA {
  id: string;
  loja_id: string;
  provider: IAProviderTipo;
  modelo: string;
  ativo: boolean;
  atendimento_automatico_ativo: boolean;
  numero_vendedor_perguntas: string | null;
  numero_aviso_equipe_horario?: string | null;
  temperatura: number;
  limite_tokens: number;
  prompt_sistema: string | null;
  created_at: string;
  updated_at: string;
}

export interface IALog {
  id: string;
  loja_id: string;
  modulo: string;
  provider: IAProviderTipo;
  modelo: string;
  tokens_entrada: number | null;
  tokens_saida: number | null;
  custo_estimado_usd: number | null;
  duracao_ms: number | null;
  sucesso: boolean;
  erro: string | null;
  cache_hit: boolean;
  created_at: string;
}

// ---- Fase 27: Central de Cotações Inteligente ----

export type StatusCotacao = "ativa" | "arquivada";

export interface Cotacao {
  id: string;
  loja_id: string;
  fornecedor: string;
  categoria: string;
  data_cotacao: string;
  status: StatusCotacao;
  observacao: string | null;
  texto_original: string;
  quantidade_aparelhos: number;
  usuario_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CotacaoItem {
  id: string;
  cotacao_id: string;
  tipo_produto: string;
  modelo: string;
  armazenamento: string | null;
  cor: string | null;
  bateria_percentual: number | null;
  preco: number;
  quantidade: number;
  garantia: string | null;
  observacao: string | null;
  created_at: string;
}

export interface MapeamentoEmojiCor {
  id: string;
  loja_id: string;
  emoji: string;
  cor: string;
  created_at: string;
}

export interface PrioridadeBuscaPreco {
  id: string;
  loja_id: string;
  ordem: string[];
  created_at: string;
  updated_at: string;
}

// ---- Fase 42: Indicações ----

export interface Indicador {
  id: string;
  loja_id: string;
  nome: string;
  telefone: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export type TipoMovimentoIndicador = "credito" | "retirada";

export interface IndicadorMovimento {
  id: string;
  indicador_id: string;
  tipo: TipoMovimentoIndicador;
  valor: number;
  motivo: string | null;
  usuario_id: string | null;
  data: string;
}

// ---- Fase 43: Catálogo de fotos ----

export interface CatalogoFoto {
  id: string;
  loja_id: string;
  descricao: string;
  caminho_storage: string;
  usuario_id: string | null;
  created_at: string;
}

// ---- Fase 44: IA pergunta pro vendedor ----

export type StatusPerguntaEquipe = "aguardando" | "respondida" | "expirada";

export interface IAPerguntaEquipe {
  id: string;
  conversa_cliente_id: string;
  card_id: string | null;
  pergunta: string;
  resposta: string | null;
  status: StatusPerguntaEquipe;
  created_at: string;
  respondida_em: string | null;
}

// ---- Fase 46: Módulo de Impressão ----

export type TipoDocumentoImpressao = "os" | "orcamento" | "venda" | "recibo" | "etiqueta" | "garantia" | "termo_entrega" | "termo_entrada" | "comprovante_aparelho" | "contrato" | "aditivo";
export type FormatoImpressao = "a4" | "cupom" | "etiqueta";
export type TipoImpressora = "a4" | "cupom" | "etiqueta";

export interface DocumentoTemplate {
  id: string;
  loja_id: string;
  tipo_documento: TipoDocumentoImpressao;
  formato: FormatoImpressao;
  nome: string;
  conteudo_html: string;
  padrao: boolean;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Impressora {
  id: string;
  loja_id: string;
  nome: string;
  tipo: TipoImpressora;
  driver: string | null;
  padrao: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ImpressoraDocumentoPreferencia {
  id: string;
  loja_id: string;
  usuario_id: string | null;
  tipo_documento: TipoDocumentoImpressao;
  impressora_id: string;
  created_at: string;
}

export interface HistoricoImpressao {
  id: string;
  loja_id: string;
  usuario_id: string | null;
  tipo_documento: TipoDocumentoImpressao;
  referencia_id: string;
  impressora_id: string | null;
  quantidade: number;
  criado_em: string;
}

// ---- Fase 50: Assinatura digital ----

export type TipoAssinanteDocumento = "cliente" | "tecnico" | "fiador" | "neotec";

export interface AssinaturaDigital {
  id: string;
  loja_id: string;
  tipo_documento: TipoDocumentoImpressao;
  referencia_id: string;
  tipo_assinante: TipoAssinanteDocumento;
  caminho_storage: string;
  usuario_id: string | null;
  criado_em: string;
}

// ---- Fase 58: Loja pública ----

export interface ProdutoLoja {
  id: string;
  categoria: string;
  marca: string | null;
  modelo: string | null;
  nome: string;
  descricao_loja: string | null;
  preco_venda: number | null;
  preco_antigo: number | null;
  selos_manuais: string[];
  slug: string;
  fotos: string[];
  mostrar_trade_in: boolean;
  /** Fase 256 */
  produto_quente: boolean;
  /** Fase 256 — shape real em `ConteudoProdutoQuente` (src/services/ia/produto-quente-ia.service.ts); tipado solto aqui pra não criar dependência circular de módulo. */
  produto_quente_conteudo: Record<string, unknown> | null;
  /** Fase 256 */
  produto_quente_video_url: string | null;
}

export interface AparelhoDisponivelLoja {
  id: string;
  cor: string | null;
  memoria: string | null;
  condicao: "novo" | "seminovo" | "usado";
  bateria: number | null;
  preco_venda: number | null;
  pecas_substituidas: string[];
  observacoes: string | null;
  fotos: string[];
  /** Fase 278 — está na loja (pronta entrega), não no fornecedor. */
  na_loja?: boolean;
}

export type StatusPedidoLoja = "novo" | "em_atendimento" | "concluido" | "cancelado";
export type OrigemFechamentoPedido = "whatsapp" | "pagamento_online";

export interface PedidoLoja {
  id: string;
  loja_id: string;
  cliente_id: string | null;
  nome_contato: string;
  telefone_contato: string;
  valor_total: number;
  status: StatusPedidoLoja;
  origem_fechamento: OrigemFechamentoPedido;
  pagamento_id_externo: string | null;
  observacao: string | null;
  created_at: string;
  updated_at: string;
}

export interface PedidoLojaItem {
  id: string;
  pedido_id: string;
  produto_id: string | null;
  aparelho_id: string | null;
  nome_exibido: string;
  quantidade: number;
  valor: number;
}

// ---- Fase 60: Trade-in ----

export type StatusTradeIn = "novo" | "em_avaliacao" | "respondido" | "concluido" | "descartado";

export interface SolicitacaoTradeIn {
  id: string;
  loja_id: string;
  nome_contato: string;
  telefone_contato: string;
  modelo_aparelho: string;
  armazenamento: string | null;
  condicao_relatada: string | null;
  observacoes: string | null;
  status: StatusTradeIn;
  created_at: string;
  updated_at: string;
}

// ---- Fase 64: CMS da Home da loja ----

export interface HeroSlide {
  id: string;
  loja_id: string;
  imagem_desktop_url: string | null;
  imagem_mobile_url: string | null;
  titulo: string;
  subtitulo: string | null;
  texto_botao: string | null;
  link_botao: string | null;
  prioridade: number;
  ativo: boolean;
  data_inicio: string | null;
  data_fim: string | null;
  created_at: string;
  updated_at: string;
}

export type TipoSecaoHome =
  | "banner" | "vitrine_produtos" | "categorias" | "trade_in"
  | "assistencia" | "avaliacoes" | "video" | "instagram" | "texto"
  | "faixa_beneficios" | "simulador_boleto" | "como_funciona" | "comparacao" | "duvidas";

export interface HomeSecao {
  id: string;
  loja_id: string;
  tipo: TipoSecaoHome;
  ordem: number;
  ativo: boolean;
  data_inicio: string | null;
  data_fim: string | null;
  configuracao: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ---- Fase 66: Catálogo Inteligente — Lacrados ----

export interface CatalogoLacradoModelo {
  id: string;
  loja_id: string;
  nome: string;
  marca: string;
  ordem: number;
  ativo: boolean;
  fotos: string[];
  created_at: string;
  updated_at: string;
}

export interface CatalogoLacradoVariante {
  id: string;
  modelo_id: string;
  cor: string;
  armazenamento: string;
  quantidade: number;
  preco_venda: number | null;
  preco_antigo: number | null;
  ativo: boolean;
  banco_imagens_grupo_id: string | null;
  fotos: string[];
  updated_at: string;
}

export type PecaSubstituida = "tela" | "bateria" | "carcaca";

// ---- Fase 69: Marketing & Conversão ----

export interface ConfigMarketingLoja {
  id: string;
  loja_id: string;
  pix_desconto_percentual: number;
  estoque_baixo_limite: number;
  contador_vendas_ativo: boolean;
  updated_at: string;
}

export interface BarraTopoItem {
  id: string;
  loja_id: string;
  texto: string;
  icone: string | null;
  ordem: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export type TipoSeloConfianca =
  | "produto_original" | "garantia" | "nota_fiscal" | "loja_fisica" | "assistencia_tecnica" | "pagamento_seguro" | "frete_gratis";

export interface SeloConfianca {
  id: string;
  loja_id: string;
  tipo: TipoSeloConfianca;
  label: string;
  ativo: boolean;
  ordem: number;
}

export type SeloManualProduto = "novidade" | "promocao" | "oferta" | "escolha_equipe";

export interface ProdutoComplementar {
  id: string;
  produto_id: string;
  complementar_produto_id: string;
  ordem: number;
}

// ---- Fase 73: Checkout Transparente / Pagamentos ----

export type StatusPagamento = "pendente" | "aprovado" | "recusado" | "cancelado" | "estornado" | "chargeback" | "expirado";
export type TipoPagamentoGateway = "pix" | "cartao_credito" | "cartao_debito" | "boleto";

export interface Pagamento {
  id: string;
  loja_id: string;
  pedido_id: string;
  gateway: string;
  payment_id: string | null;
  status: StatusPagamento;
  tipo_pagamento: TipoPagamentoGateway | null;
  parcelas: number | null;
  valor: number;
  valor_liquido: number | null;
  taxa_gateway: number | null;
  pix_qrcode: string | null;
  pix_copia_cola: string | null;
  pix_expira_em: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ConfiguracaoGatewayPagamento {
  id: string;
  loja_id: string;
  gateway: string;
  public_key: string | null;
  access_token: string | null;
  webhook_secret: string | null;
  modo: "sandbox" | "producao";
  ativo: boolean;
  ultimo_teste_conexao_em: string | null;
  ultimo_teste_conexao_sucesso: boolean | null;
  ultimo_webhook_recebido_em: string | null;
  ultimo_pagamento_aprovado_em: string | null;
  updated_at: string;
}

// ---- Fase 80: Regras de lucro + campos extras de seminovo ----

export type TipoRegraLucro = "fixo" | "percentual" | "faixa";

export interface RegraLucro {
  id: string;
  loja_id: string;
  nome: string;
  tipo: TipoRegraLucro;
  valor_fixo: number | null;
  percentual: number | null;
  ativa: boolean;
  padrao: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegraLucroFaixa {
  id: string;
  regra_id: string;
  valor_ate: number | null;
  lucro: number;
  ordem: number;
}

// ---- Fase 81: Central da Loja — Marcas, Coleções, Cupons, Fretes, Avaliações, SEO ----

export interface Marca { id: string; loja_id: string; nome: string; ativo: boolean }

export interface Colecao { id: string; loja_id: string; nome: string; descricao: string | null; ativo: boolean; ordem: number }

export type TipoDescontoCupom = "percentual" | "valor_fixo" | "cashback";

export interface Cupom {
  id: string; loja_id: string; codigo: string; tipo_desconto: TipoDescontoCupom; valor: number;
  valor_minimo_pedido: number | null; limite_uso: number | null; usos: number;
  valido_de: string | null; valido_ate: string | null; ativo: boolean; created_at: string;
}

export interface RegraFrete { id: string; loja_id: string; regiao: string; valor: number; prazo_dias_uteis: number; ativo: boolean; ordem: number; nacional: boolean }

export interface AvaliacaoLoja {
  id: string; loja_id: string; produto_id: string | null; nome_cliente: string; cidade: string | null;
  nota: number; comentario: string | null; foto_url: string | null; aprovado: boolean; created_at: string;
}

export interface ConfigSeoLoja { id: string; loja_id: string; titulo_padrao: string | null; descricao_padrao: string | null; updated_at: string }

// ---- Fase 257: editar preço de venda pelo Estoque ----

export interface PrecoVendaHistorico {
  id: string;
  loja_id: string;
  entidade: "produto" | "aparelho";
  entidade_id: string;
  nome_exibido: string;
  preco_anterior: number | null;
  preco_novo: number;
  usuario_id: string | null;
  usuario_nome: string | null;
  criado_em: string;
}

// ---- Fase 88: Pricing Engine ----

export interface ConfiguracaoPrecificacao {
  id: string;
  loja_id: string;
  modo_juros: "repassar_juros" | "embutir_juros";
  desconto_pix_percentual: number;
  parcelas_sem_juros_ate: number;
  cashback_percentual_padrao: number;
  whatsapp_notificacao_staff: string | null;
  gateway_referencia: string;
  updated_at: string;
}

export interface TaxaParcelamentoDb {
  id: string;
  loja_id: string;
  parcela: number;
  taxa_percentual: number;
  ativo: boolean;
}
