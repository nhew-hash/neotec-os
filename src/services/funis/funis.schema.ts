import { z } from "zod";
import {
  DIFERENCA_TROCA, ENTRADA_QUERO, MAX_PAGAMENTOS, MENSAL_BOLETO, MODELO_BOLETO_VALIDO, MODELOS_QUERO,
  MODELOS_TROCA, OBJETIVO_QUERO, PAGAMENTO_QUERO, type Opcao,
} from "./funis";

const umaDas = (opcoes: Opcao[], msg: string) =>
  z.string().refine((v) => opcoes.some((o) => o.valor === v), { message: msg });
const textoCurto = z.string().trim().max(120);

const atribuicao = z.object({
  utmSource: z.string().max(200).nullish(),
  utmMedium: z.string().max(200).nullish(),
  utmCampaign: z.string().max(200).nullish(),
  utmContent: z.string().max(200).nullish(),
  utmTerm: z.string().max(200).nullish(),
  fbclid: z.string().max(500).nullish(),
  fbc: z.string().max(500).nullish(),
  fbp: z.string().max(200).nullish(),
  sessaoUid: z.string().max(100).nullish(),
  pagina: z.string().max(500).nullish(),
  // Fase 283 — ids do Meta na URL do anúncio e datas da visita
  campaignId: z.string().regex(/^\d{1,30}$/).nullish(),
  adsetId: z.string().regex(/^\d{1,30}$/).nullish(),
  adId: z.string().regex(/^\d{1,30}$/).nullish(),
  capturadaEm: z.string().datetime().nullish(),
  primeiraVisitaEm: z.string().datetime().nullish(),
  primeiraUtmCampaign: z.string().max(200).nullish(),
  primeiraUtmContent: z.string().max(200).nullish(),
}).partial();

const base = {
  nome: z.string().trim().min(2, "Informe seu nome").max(80),
  whatsapp: z.string().trim().min(10, "Informe seu WhatsApp").max(25),
  consentimento: z.literal(true, { errorMap: () => ({ message: "É preciso concordar com o uso dos dados para o atendimento" }) }),
  /** Mesmo id do evento Lead no Pixel do navegador (deduplicação com a CAPI). */
  eventId: z.string().uuid(),
  atribuicao: atribuicao.optional(),
  /** Pergunta opcional (Neotec Empresas): "Você trabalha ou estuda nesta instituição?" — não é comprovação de vínculo. */
  vinculoInstituicao: z.enum(["trabalho", "estudo", "ambos", "outro"]).nullish(),
};

export const leadFunilSchema = z.discriminatedUnion("funil", [
  z.object({
    funil: z.literal("iphone_boleto"),
    respostas: z.object({
      // caução em reais, só dígitos ("1600")
      entrada: z.string().trim().regex(/^\d{1,6}$/, "Informe o valor do caução"),
      temUsado: z.boolean(),
      modeloUsado: textoCurto.optional(),
      mensal: umaDas(MENSAL_BOLETO, "Escolha o valor mensal"),
      modeloDesejado: z.string().regex(MODELO_BOLETO_VALIDO, "Escolha o modelo"),
      cidade: z.string().trim().max(80).optional(),
    }),
    ...base,
  }),
  z.object({
    funil: z.literal("quero_meu_iphone"),
    respostas: z.object({
      objetivo: umaDas(OBJETIVO_QUERO, "Escolha o que deseja fazer"),
      possuiIphone: z.boolean(),
      modeloAtual: textoCurto.optional(),
      entrada: umaDas(ENTRADA_QUERO, "Escolha a entrada"),
      pagamentos: z.array(umaDas(PAGAMENTO_QUERO, "Forma de pagamento inválida")).min(1, "Escolha a forma de pagamento").max(MAX_PAGAMENTOS, `Escolha até ${MAX_PAGAMENTOS} formas`),
      modeloDesejado: umaDas(MODELOS_QUERO, "Escolha o modelo"),
    }),
    ...base,
  }),
  z.object({
    funil: z.literal("troque_seu_iphone"),
    respostas: z.object({
      modeloAtual: textoCurto.min(2, "Informe o modelo do seu iPhone"),
      modeloDesejado: umaDas(MODELOS_TROCA, "Escolha o modelo"),
      diferenca: umaDas(DIFERENCA_TROCA, "Escolha quanto pretende investir"),
    }),
    ...base,
  }),
]);

export type LeadFunilInput = z.infer<typeof leadFunilSchema>;
