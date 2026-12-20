/**
 * NEONEX — quadro manual de clientes (Fase 286). Separado do CRM da loja:
 * a funcionária cadastra à mão, qualifica na 1ª call seguindo o roteiro da
 * ficha e move o cliente pelas etapas até a entrega.
 * Só regras puras aqui (sem Supabase), para poderem ser testadas.
 */
import type { CargoUsuario } from "@/types";

export const CARGOS_NEONEX: readonly CargoUsuario[] = ["admin", "gerente", "vendedor"];

export const ETAPAS_NEONEX = [
  { id: "novo", label: "Novo", descricao: "Chegou, ainda sem call" },
  { id: "call_marcada", label: "Call marcada", descricao: "1ª call com a equipe" },
  { id: "call_nhew", label: "Call com o Nhew", descricao: "Passou na 1ª call" },
  { id: "visita_integracao", label: "Visita de integração", descricao: "Visita agendada" },
  { id: "entrega", label: "Entrega", descricao: "Projeto em entrega" },
  { id: "perdido", label: "Perdido", descricao: "Caiu fora" },
] as const;

export type EtapaNeonex = (typeof ETAPAS_NEONEX)[number]["id"];

export const TAMANHOS_EMPRESA = ["Só o dono", "2 a 5 pessoas", "6 a 20 pessoas", "21 a 50 pessoas", "Mais de 50 pessoas"] as const;

export const ORIGENS_NEONEX = ["Anúncio", "Indicação", "WhatsApp", "Instagram", "Visita", "Outro"] as const;

export const FAIXAS_ORCAMENTO = [
  { id: "fez_sentido", label: "Fez sentido" },
  { id: "precisa_pensar", label: "Precisa pensar" },
  { id: "acima", label: "Acima do que pode" },
  { id: "nao_perguntado", label: "Ainda não falei" },
] as const;

export type FaixaOrcamento = (typeof FAIXAS_ORCAMENTO)[number]["id"];

/** Roteiro da 1ª call, na ordem em que a funcionária pergunta. */
export const ROTEIRO_CALL = {
  ramo: "Qual é o ramo da sua empresa?",
  tamanho_empresa: "Quantas pessoas trabalham com você hoje?",
  maior_dor: "Hoje, o que mais toma seu tempo ou dá dor de cabeça no negócio?",
  como_faz_hoje: "Como vocês resolvem isso hoje? (planilha, caderno, WhatsApp, outro sistema…)",
  solucao_desejada: "Se tivesse um sistema ou automação pra isso, o que ele precisaria fazer?",
  faixa_orcamento: "Nossos projetos costumam ficar entre R$ 2 mil e R$ 4 mil. Isso cabe no que você imaginava?",
  data_call_nhew: "Se fez sentido: marque a 2ª call, com o Nhew.",
} as const;

export interface ClienteNeonex {
  id: string;
  nome: string;
  empresa: string | null;
  telefone: string | null;
  email: string | null;
  cidade: string | null;
  origem: string | null;
  ramo: string | null;
  tamanho_empresa: string | null;
  maior_dor: string | null;
  como_faz_hoje: string | null;
  solucao_desejada: string | null;
  faixa_orcamento: FaixaOrcamento | null;
  anotacoes: string | null;
  etapa: EtapaNeonex;
  data_call: string | null;
  data_call_nhew: string | null;
  data_visita: string | null;
  data_entrega: string | null;
  motivo_perda: string | null;
  created_at: string;
  updated_at: string;
}

export type ClienteNeonexInput = Omit<ClienteNeonex, "id" | "created_at" | "updated_at">;

const CAMPOS_TEXTO = [
  "nome", "empresa", "telefone", "email", "cidade", "origem", "ramo", "tamanho_empresa",
  "maior_dor", "como_faz_hoje", "solucao_desejada", "anotacoes", "motivo_perda",
] as const;

export function ehEtapa(v: unknown): v is EtapaNeonex {
  return typeof v === "string" && ETAPAS_NEONEX.some((e) => e.id === v);
}

export function ehFaixa(v: unknown): v is FaixaOrcamento {
  return typeof v === "string" && FAIXAS_ORCAMENTO.some((f) => f.id === v);
}

export function rotuloEtapa(etapa: string): string {
  return ETAPAS_NEONEX.find((e) => e.id === etapa)?.label ?? etapa;
}

export function rotuloFaixa(faixa: string | null): string | null {
  if (!faixa) return null;
  return FAIXAS_ORCAMENTO.find((f) => f.id === faixa)?.label ?? null;
}

function texto(v: unknown, max = 4000): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t ? t : null;
}

function dataIso(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function dataDia(v: unknown): string | null {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

/** Limpa e valida o que vem do formulário. Nunca confia no cliente. */
export function normalizarClienteNeonex(bruto: Record<string, unknown>): { ok: true; dados: ClienteNeonexInput } | { ok: false; erro: string } {
  const campos = Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, texto(bruto[c])])) as Record<(typeof CAMPOS_TEXTO)[number], string | null>;
  if (!campos.nome) return { ok: false, erro: "Informe o nome do cliente." };
  const etapa = bruto.etapa ?? "novo";
  if (!ehEtapa(etapa)) return { ok: false, erro: "Etapa inválida." };
  const faixa = bruto.faixa_orcamento ? (ehFaixa(bruto.faixa_orcamento) ? bruto.faixa_orcamento : null) : null;
  return {
    ok: true,
    dados: {
      ...campos,
      nome: campos.nome,
      faixa_orcamento: faixa,
      etapa,
      data_call: dataIso(bruto.data_call),
      data_call_nhew: dataIso(bruto.data_call_nhew),
      data_visita: dataIso(bruto.data_visita),
      data_entrega: dataDia(bruto.data_entrega),
      motivo_perda: etapa === "perdido" ? campos.motivo_perda : null,
    },
  };
}

/** A data que importa no card, conforme a etapa. */
export function proximoCompromisso(c: Pick<ClienteNeonex, "etapa" | "data_call" | "data_call_nhew" | "data_visita" | "data_entrega">): { rotulo: string; data: string } | null {
  switch (c.etapa) {
    case "call_marcada":
      return c.data_call ? { rotulo: "Call", data: c.data_call } : null;
    case "call_nhew":
      return c.data_call_nhew ? { rotulo: "Call com o Nhew", data: c.data_call_nhew } : null;
    case "visita_integracao":
      return c.data_visita ? { rotulo: "Visita", data: c.data_visita } : null;
    case "entrega":
      return c.data_entrega ? { rotulo: "Entrega", data: `${c.data_entrega}T12:00:00-03:00` } : null;
    default:
      return null;
  }
}

/** Fuso fixo da loja (Brasil sem horário de verão desde 2019). */
const OFFSET_LOJA = "-03:00";

/** ISO → valor de <input type="datetime-local"> no horário de Brasília (igual no servidor e no navegador). */
export function isoParaCampoLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const local = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

/** Valor de <input type="datetime-local"> (horário de Brasília) → ISO. */
export function campoLocalParaIso(valor: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  return new Date(`${valor}:00${OFFSET_LOJA}`).toISOString();
}

/** Texto do histórico quando a etapa muda. */
export function descricaoMudancaEtapa(de: string | null, para: string): string {
  return de ? `Etapa: ${rotuloEtapa(de)} → ${rotuloEtapa(para)}` : `Cadastrado em ${rotuloEtapa(para)}`;
}
