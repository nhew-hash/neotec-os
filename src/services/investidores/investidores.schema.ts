import { z } from "zod";

export const investidorSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do investidor"),
  telefone: z.string().trim().optional().or(z.literal("")),
  observacoes: z.string().trim().optional().or(z.literal("")),
});
export type InvestidorFormValues = z.infer<typeof investidorSchema>;

export const movimentoInvestidorSchema = z.object({
  investidor_id: z.string().uuid(),
  tipo: z.enum(["aporte", "saque", "retorno", "reinvestimento"]),
  valor: z.coerce.number().positive("Informe um valor válido"),
  observacao: z.string().trim().optional().or(z.literal("")),
  /** Data do Pix (AAAA-MM-DD). Vazio = agora. */
  data: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida").optional().or(z.literal("")),
});
export type MovimentoInvestidorFormValues = z.infer<typeof movimentoInvestidorSchema>;

export const vendaInvestidorSchema = z.object({
  investidor_id: z.string().uuid(),
  data: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  aparelho: z.string().trim().min(2, "Informe o aparelho (ou \"iPhone não identificado\")"),
  valor_compra: z.coerce.number().nonnegative().optional(),
  valor_venda: z.coerce.number().nonnegative().optional(),
  lucro_investidor: z.coerce.number().nonnegative("Informe o lucro do investidor"),
  simulada: z.boolean(),
  status: z.enum(["vendido", "em_estoque"]),
  observacao: z.string().trim().optional().or(z.literal("")),
});
export type VendaInvestidorFormValues = z.infer<typeof vendaInvestidorSchema>;
