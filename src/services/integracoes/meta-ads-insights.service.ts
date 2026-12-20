import { createHmac } from "crypto";

/**
 * Leitura de métricas do Meta Ads (Marketing API, somente leitura) — Fase 283.
 * Usa META_ADS_ACCESS_TOKEN + META_ADS_AD_ACCOUNT_ID (e META_ADS_APP_SECRET,
 * se existir, para o appsecret_proof). Token só no servidor.
 * Sem credencial devolve `configurado: false` — nunca inventa número.
 */

const GRAPH_API_VERSION = "v21.0";

/** Uma linha por anúncio (o nome do anúncio "NE | 01 | MATABOI" diz a instituição). */
export interface InsightMeta {
  adId: string;
  adName: string;
  adsetName: string;
  gasto: number;
  impressoes: number;
  alcance: number;
  cliques: number;
  cliquesLink: number;
}

export type ResultadoInsights =
  | { configurado: false; motivo: string }
  | { configurado: true; erro?: string; porAnuncio: InsightMeta[]; alcanceCampanha: number | null };

function credenciais() {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  const conta = process.env.META_ADS_AD_ACCOUNT_ID?.replace(/^act_/, "");
  if (!token || !conta) return null;
  const segredo = process.env.META_ADS_APP_SECRET;
  const prova = segredo ? createHmac("sha256", segredo).update(token).digest("hex") : null;
  return { token, conta, prova };
}

async function buscar(conta: string, params: Record<string, string>, token: string, prova: string | null) {
  const q = new URLSearchParams({ ...params, access_token: token, ...(prova ? { appsecret_proof: prova } : {}) });
  const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/act_${conta}/insights?${q}`, { cache: "no-store" });
  const json = (await res.json()) as { data?: Record<string, string>[]; error?: { message: string } };
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
  return json.data ?? [];
}

/** Métricas por anúncio de uma campanha (pelo nome), no período [de, ate] (YYYY-MM-DD). */
export async function obterInsightsCampanha(input: { nomeCampanhaContem: string; de: string; ate: string }): Promise<ResultadoInsights> {
  const c = credenciais();
  if (!c) return { configurado: false, motivo: "Faltam META_ADS_ACCESS_TOKEN e META_ADS_AD_ACCOUNT_ID no ambiente." };
  const base = {
    time_range: JSON.stringify({ since: input.de, until: input.ate }),
    filtering: JSON.stringify([{ field: "campaign.name", operator: "CONTAIN", value: input.nomeCampanhaContem }]),
    limit: "200",
  };
  try {
    const [anuncios, campanha] = await Promise.all([
      buscar(c.conta, { ...base, level: "ad", fields: "ad_id,ad_name,adset_name,spend,impressions,reach,clicks,inline_link_clicks" }, c.token, c.prova),
      buscar(c.conta, { ...base, level: "campaign", fields: "campaign_id,reach" }, c.token, c.prova),
    ]);
    const n = (v: string | undefined) => (v ? Number(v) || 0 : 0);
    return {
      configurado: true,
      porAnuncio: anuncios.map((r) => ({
        adId: r.ad_id, adName: r.ad_name, adsetName: r.adset_name, gasto: n(r.spend), impressoes: n(r.impressions), alcance: n(r.reach), cliques: n(r.clicks), cliquesLink: n(r.inline_link_clicks),
      })),
      alcanceCampanha: campanha.length ? campanha.reduce((s, r) => s + n(r.reach), 0) : null,
    };
  } catch (err) {
    return { configurado: true, erro: err instanceof Error ? err.message : "Erro ao consultar o Meta", porAnuncio: [], alcanceCampanha: null };
  }
}
