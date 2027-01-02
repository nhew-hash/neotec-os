import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Contexto que a IA de atendimento recebe a cada resposta: o estoque do
 * dia inteiro (resumido), as taxas do cartão e a conversa completa. Antes
 * a IA recebia só um "preço encontrado" por busca de palavra-chave — e
 * errava feio (ex: citava capinha de R$79 como preço do iPhone 16).
 */

export interface LinhaEstoque {
  categoria: string;
  modelo: string;
  condicao: string;
  memoria: string | null;
  quantidade: number;
  aPartirDe: number;
  cores: string[];
  bateriaMin: number | null;
  bateriaMax: number | null;
}

interface ItemBruto {
  categoria: string;
  modelo: string;
  condicao: string;
  memoria: string | null;
  preco: number;
  cor: string | null;
  bateria: number | null;
}

function normalizarMemoria(m: string | null): string | null {
  if (!m) return null;
  const t = m.trim().toUpperCase().replace(/\s+/g, "");
  if (!t || t === "—" || t === "-") return null;
  if (/^\d+$/.test(t)) return `${t}GB`;
  return t;
}

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}

/**
 * Agrupa por modelo + memória + condição. Descarta preço muito abaixo do
 * resto do grupo (< 60% da mediana) — cadastro errado (custo no lugar do
 * preço de venda) que a IA não pode repetir pro cliente.
 */
export function agruparEstoque(itens: ItemBruto[]): LinhaEstoque[] {
  const grupos = new Map<string, ItemBruto[]>();
  for (const item of itens) {
    if (!item.preco || item.preco <= 0) continue;
    const chave = [item.categoria, item.modelo.trim().toLowerCase(), item.condicao, normalizarMemoria(item.memoria) ?? "?"].join("|");
    const lista = grupos.get(chave) ?? [];
    lista.push(item);
    grupos.set(chave, lista);
  }

  const linhas: LinhaEstoque[] = [];
  for (const lista of Array.from(grupos.values())) {
    const med = mediana(lista.map((i) => i.preco));
    const validos = lista.filter((i) => i.preco >= med * 0.6);
    if (validos.length === 0) continue;
    const baterias = validos.map((i) => i.bateria).filter((b): b is number => typeof b === "number" && b > 0);
    const cores = Array.from(
      new Set(validos.map((i) => (i.cor ?? "").trim()).filter((c) => c && !/não informada/i.test(c)))
    );
    linhas.push({
      categoria: validos[0].categoria,
      modelo: validos[0].modelo.trim(),
      condicao: validos[0].condicao,
      memoria: normalizarMemoria(validos[0].memoria),
      quantidade: validos.length,
      aPartirDe: Math.min(...validos.map((i) => i.preco)),
      cores,
      bateriaMin: baterias.length ? Math.min(...baterias) : null,
      bateriaMax: baterias.length ? Math.max(...baterias) : null,
    });
  }

  return linhas.sort((a, b) => a.categoria.localeCompare(b.categoria) || a.modelo.localeCompare(b.modelo, "pt-BR", { numeric: true }) || a.aPartirDe - b.aPartirDe);
}

/** Valor da parcela no cartão: à vista / (1 - taxa) / parcelas — mesma conta usada pela equipe. */
export function valorParcelaCartao(aVista: number, parcelas: number, taxas: Map<number, number>): number | null {
  const taxa = taxas.get(parcelas);
  if (taxa == null) return null;
  return Math.round(((aVista / (1 - taxa / 100)) / parcelas) * 100) / 100;
}

const brl = (v: number) => `R$${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function formatarEstoqueParaPrompt(linhas: LinhaEstoque[], taxas: Map<number, number>): string {
  if (linhas.length === 0) return "(estoque vazio no sistema agora)";
  return linhas
    .map((l) => {
      const p12 = valorParcelaCartao(l.aPartirDe, 12, taxas);
      const p18 = valorParcelaCartao(l.aPartirDe, 18, taxas);
      const partes = [
        `${l.modelo}${l.memoria ? ` ${l.memoria}` : ""} ${l.condicao}`,
        `a partir de ${brl(l.aPartirDe)} à vista`,
        p12 ? `12x ${brl(p12)}` : null,
        p18 ? `18x ${brl(p18)}` : null,
        `${l.quantidade} un.`,
        l.cores.length ? `cores: ${l.cores.join(", ")}` : null,
        l.bateriaMin != null ? `bateria ${l.bateriaMin === l.bateriaMax ? `${l.bateriaMin}%` : `${l.bateriaMin}-${l.bateriaMax}%`}` : null,
      ].filter(Boolean);
      return `- ${partes.join(" | ")}`;
    })
    .join("\n");
}

export async function carregarTaxasCartao(): Promise<Map<number, number>> {
  const supabase = createAdminClient();
  const { data } = await supabase.from("tabela_taxas_parcelamento").select("parcela, taxa_percentual").eq("ativo", true);
  return new Map((data ?? []).map((t) => [Number(t.parcela), Number(t.taxa_percentual)]));
}

/**
 * Tabela da locação (NeoLoc) que o dono cadastrou no Crediário (ci_condicoes).
 * Vai junto do estoque pra IA poder dizer "como fica na locação" com os números reais.
 */
export async function carregarTabelaLocacao(): Promise<string> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("ci_condicoes")
    .select("modelo, entrada, parcelas, valor_parcela")
    .eq("modalidade", "neoloc")
    .eq("ativo", true)
    .order("entrada", { ascending: true })
    .limit(100);
  return formatarTabelaLocacao((data ?? []) as { modelo: string; entrada: number | string; parcelas: number; valor_parcela: number | string }[]);
}

export function formatarTabelaLocacao(linhas: { modelo: string; entrada: number | string; parcelas: number; valor_parcela: number | string }[]): string {
  if (linhas.length === 0) return "";
  const real = (v: number | string) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const corpo = linhas.map((l) => `- ${l.modelo}: caução de ${real(l.entrada)} + ${l.parcelas}x de ${real(l.valor_parcela)} por mês`).join("\n");
  return `TABELA DA LOCAÇÃO (plano mensal; preço fixo por modelo, não depende do estoque; SÓ iPhone SEMINOVO, nunca lacrado; sem consulta ao SPC; valores da loja):\n${corpo}`;
}

export async function carregarEstoqueResumido(): Promise<LinhaEstoque[]> {
  const supabase = createAdminClient();

  const [{ data: aparelhos }, { data: lacrados }, { data: produtos }] = await Promise.all([
    supabase
      .from("aparelhos")
      .select("cor, memoria, bateria, condicao, preco_venda, produto:produtos!inner(nome, categoria)")
      .eq("status", "disponivel")
      .not("preco_venda", "is", null)
      .limit(2000),
    supabase
      .from("catalogo_lacrados_variantes")
      .select("cor, armazenamento, preco_venda, quantidade, modelo:catalogo_lacrados_modelos!inner(nome, ativo)")
      .eq("ativo", true)
      .gt("quantidade", 0)
      .not("preco_venda", "is", null)
      .limit(500),
    supabase
      .from("produtos")
      .select("nome, categoria, preco_venda")
      .eq("status", "ativo")
      .eq("visivel_loja", true)
      .not("categoria", "in", "(iphone,android)")
      .not("preco_venda", "is", null)
      .limit(300),
  ]);

  const itens: ItemBruto[] = [];
  for (const a of aparelhos ?? []) {
    const produto = a.produto as unknown as { nome: string; categoria: string };
    itens.push({
      categoria: produto.categoria,
      modelo: /^\d/.test(produto.nome) ? `iPhone ${produto.nome}` : produto.nome,
      condicao: a.condicao === "novo" ? "lacrado" : (a.condicao ?? "seminovo"),
      memoria: a.memoria,
      preco: Number(a.preco_venda),
      cor: a.cor,
      bateria: a.bateria,
    });
  }
  for (const v of lacrados ?? []) {
    const modelo = v.modelo as unknown as { nome: string; ativo: boolean };
    if (!modelo.ativo) continue;
    for (let i = 0; i < Math.max(1, Number(v.quantidade)); i++) {
      itens.push({ categoria: "iphone", modelo: modelo.nome, condicao: "lacrado", memoria: v.armazenamento, preco: Number(v.preco_venda), cor: v.cor, bateria: null });
    }
  }
  for (const p of produtos ?? []) {
    itens.push({ categoria: p.categoria, modelo: p.nome, condicao: "novo", memoria: null, preco: Number(p.preco_venda), cor: null, bateria: null });
  }

  return agruparEstoque(itens);
}

export interface MensagemTranscricao {
  direcao: "entrada" | "saida";
  tipo: string;
  conteudo: string | null;
  criado_em: string;
  enviado_por_ia?: boolean | null;
  enviado_por?: string | null;
  /** Áudio transcrito / foto descrita (ver atendimento-midia.service). */
  transcricao_midia?: string | null;
}

const fmtHora = (iso: string) => {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};

/** Conversa em texto, com quem falou e quando — a IA precisa ver o que a Julya já disse pra não repetir nem contradizer. */
export function montarTranscricao(mensagens: MensagemTranscricao[], ehAutomatica: (m: MensagemTranscricao) => boolean): string {
  return mensagens
    .map((m) => {
      const quem = m.direcao === "entrada" ? "CLIENTE" : m.enviado_por_ia ? "IA (você)" : ehAutomatica(m) ? "SAUDAÇÃO AUTOMÁTICA" : "LOJA (Julya/equipe)";
      if (m.direcao === "entrada" && (m.tipo === "audio" || m.tipo === "imagem")) {
        const rotulo = m.tipo === "audio" ? "áudio" : "foto";
        const legenda = m.conteudo && m.conteudo !== `[${m.tipo}]` ? ` Legenda: ${m.conteudo}` : "";
        const lido = m.transcricao_midia ? `${rotulo}: ${m.transcricao_midia}` : `${rotulo} que não foi possível ${m.tipo === "audio" ? "ouvir" : "ver"}`;
        return `[${fmtHora(m.criado_em)}] ${quem}: [${lido}]${legenda}`;
      }
      const corpo = m.tipo === "texto" ? (m.conteudo ?? "").trim() : `[${m.tipo}${m.conteudo && m.conteudo !== `[${m.tipo}]` ? `: ${m.conteudo}` : ""}]`;
      return `[${fmtHora(m.criado_em)}] ${quem}: ${corpo}`;
    })
    .join("\n");
}
