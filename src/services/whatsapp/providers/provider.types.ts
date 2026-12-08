import type { ResultadoEnvioWhatsapp } from "../whatsapp.types";
import type { IntegracaoWhatsapp } from "@/types";

/**
 * Contrato único que TODO provedor de WhatsApp precisa cumprir. O resto
 * do sistema (CRM, automação, atendimento, OS) conversa só com isso —
 * nunca importa nada específico da Meta ou do WhatsApp Web diretamente.
 * Adicionar um terceiro provedor no futuro significa implementar esta
 * interface de novo, sem tocar em mais nada.
 */
export interface WhatsappProvider {
  /** Nome do provedor, pra log e exibição. */
  readonly nome: string;

  /**
   * Envia uma mensagem de texto simples. `jidDireto`, quando presente,
   * é o identificador exato de resposta que o provedor deu na última
   * mensagem recebida (relevante só pro WhatsApp Web — contas migradas
   * pra "LID" às vezes não têm telefone real disponível, mas dá pra
   * responder direto pro identificador mesmo assim). A Meta Cloud API
   * ignora esse parâmetro, sempre usa o telefone.
   */
  enviarTexto(telefone: string, texto: string, jidDireto?: string): Promise<ResultadoEnvioWhatsapp>;

  /**
   * Envia mídia — áudio (gravado na hora) ou imagem (foto do catálogo,
   * URL pública estável). `urlMidia` já é uma URL utilizável pelo
   * provider (assinada temporária pro áudio, pública fixa pra foto do
   * catálogo) — o provider não tem credencial pra acessar o Storage por
   * conta própria.
   */
  enviarMidia(
    telefone: string,
    tipo: "audio" | "imagem",
    urlMidia: string,
    mimeType: string,
    jidDireto?: string,
    legenda?: string
  ): Promise<ResultadoEnvioWhatsapp>;

  /**
   * Envia um template pré-aprovado. Só a Meta Cloud API tem esse
   * conceito de verdade (janela de 24h) — o WhatsApp Web ignora e envia
   * como texto simples, porque não tem essa restrição.
   */
  enviarTemplate(
    telefone: string,
    nomeTemplate: string,
    idioma: string,
    variaveis: string[]
  ): Promise<ResultadoEnvioWhatsapp>;

  /**
   * Avisa o WhatsApp que as mensagens recebidas foram lidas (tiques azuis para o
   * cliente; some o contador no aparelho da loja). Opcional: só o WhatsApp Web
   * implementa hoje.
   */
  marcarComoLida?(jid: string, idsMensagens: string[]): Promise<{ ok: boolean; motivo?: string }>;

  /** Coloca/tira uma etiqueta do WhatsApp Business na conversa. Opcional: só o WhatsApp Web. */
  alterarEtiquetaConversa?(input: { telefone: string; jid?: string | null; etiquetaExternaId: string; acao: "adicionar" | "remover" }): Promise<{ ok: boolean; motivo?: string }>;

  /** Pede ao WhatsApp para reenviar todas as etiquetas e associações. Opcional: só o WhatsApp Web. */
  sincronizarEtiquetas?(): Promise<{ ok: boolean; motivo?: string }>;

  /** Estado atual da conexão — usado pro card do Dashboard e a tela de Configurações. */
  obterStatus(): Promise<Pick<IntegracaoWhatsapp, "status" | "numero" | "ultima_conexao" | "mensagens_hoje">>;
}
