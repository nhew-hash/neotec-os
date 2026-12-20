/**
 * Campanha NEOTEC EMPRESAS (Fase 283) — 12 anúncios, um por instituição de
 * Araguari, todos levando ao funil /quero-meu-iphone com UTMs próprias.
 *
 * IMPORTANTE: a instituição aqui é só a ORIGEM PUBLICITÁRIA (de qual anúncio
 * a pessoa veio). Não é comprovação de vínculo de trabalho/estudo — isso é
 * a pergunta opcional `vinculo_instituicao` no formulário.
 *
 * Não existe acordo/parceria com essas empresas: nunca usar estes nomes em
 * texto que sugira condição exclusiva ou parceria oficial.
 */

export const CAMPANHA_NEOTEC_EMPRESAS = "neotec_empresas";

/** Rota do funil usada pelos 12 anúncios (funil existente, Fase 282). */
export const ROTA_FUNIL_NEOTEC_EMPRESAS = "/quero-meu-iphone";
export const DOMINIO_SITE = "https://neotecbrasil.com";

export interface InstituicaoCampanha {
  /** 1..12 — também vai no nome do conjunto/anúncio no Meta ("NE | 01 | ..."). */
  ordem: number;
  /** Valor de utm_content. */
  slug: string;
  /** Nome exibido no painel/CRM. */
  nome: string;
  /** Pasta dos vídeos (NEOTEC EMPRESAS/01-MATABOI ...). */
  pasta: string;
  /** Outros utm_content aceitos para a mesma instituição (grafias antigas). */
  aliases?: string[];
}

export const INSTITUICOES_NEOTEC_EMPRESAS: readonly InstituicaoCampanha[] = [
  { ordem: 1, slug: "mataboi", nome: "Mataboi", pasta: "01-MATABOI" },
  { ordem: 2, slug: "santalucia", nome: "Frigorífico Santa Lúcia", pasta: "02-SANTA-LUZIA", aliases: ["santaluzia"] },
  { ordem: 3, slug: "selecta", nome: "CJ Selecta", pasta: "03-SELECTA" },
  { ordem: 4, slug: "roisesconselho", nome: "Roises Conselho", pasta: "04-ROISES-CONSELHO" },
  { ordem: 5, slug: "maguary", nome: "Maguary", pasta: "05-MAGUARY" },
  { ordem: 6, slug: "totalservice", nome: "Total Service", pasta: "06-TOTAL-SERVICE" },
  { ordem: 7, slug: "vli", nome: "VLI", pasta: "07-VLI" },
  { ordem: 8, slug: "trebeschi", nome: "Trebeschi", pasta: "08-TREBESCHI" },
  { ordem: 9, slug: "hospitalsagradafamilia", nome: "Hospital Sagrada Família", pasta: "09-HOSPITAL-SAGRADA-FAMILIA", aliases: ["hospitalsagradofamilia"] },
  { ordem: 10, slug: "imepac", nome: "IMEPAC", pasta: "10-IMEPAC" },
  { ordem: 11, slug: "sicoobaracoop", nome: "Sicoob Aracoop", pasta: "11-SICOOB-ARACOOP" },
  { ordem: 12, slug: "sicoobaracredi", nome: "Sicoob Aracredi", pasta: "12-SICOOB-ARACREDI" },
];

export const VINCULOS_INSTITUICAO = [
  { valor: "trabalho", rotulo: "Trabalho" },
  { valor: "estudo", rotulo: "Estudo" },
  { valor: "ambos", rotulo: "Trabalho e estudo" },
  { valor: "outro", rotulo: "Outro" },
] as const;
export type VinculoInstituicao = (typeof VINCULOS_INSTITUICAO)[number]["valor"];

const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Instituição pela UTM — só quando a campanha é a NEOTEC EMPRESAS. Nunca confia em nome vindo do navegador. */
export function instituicaoPorUtm(utmCampaign: string | null | undefined, utmContent: string | null | undefined): InstituicaoCampanha | null {
  if (!utmCampaign || !utmContent) return null;
  if (normalizar(utmCampaign) !== normalizar(CAMPANHA_NEOTEC_EMPRESAS)) return null;
  const c = normalizar(utmContent);
  return INSTITUICOES_NEOTEC_EMPRESAS.find((i) => i.slug === c || i.aliases?.includes(c)) ?? null;
}

export function instituicaoPorSlug(slug: string | null | undefined): InstituicaoCampanha | null {
  if (!slug) return null;
  const c = normalizar(slug);
  return INSTITUICOES_NEOTEC_EMPRESAS.find((i) => i.slug === c || i.aliases?.includes(c)) ?? null;
}

/** Instituição pelo nome do anúncio no Meta ("NE | 01 | MATABOI ..."). Campanha usa 1 conjunto com 12 anúncios. */
export function instituicaoPorNomeMeta(nome: string | null | undefined): InstituicaoCampanha | null {
  const m = /^\s*NE\s*\|\s*(\d{1,2})\b/i.exec(nome ?? "");
  if (!m) return null;
  return INSTITUICOES_NEOTEC_EMPRESAS.find((i) => i.ordem === Number(m[1])) ?? null;
}

/** URL final de cada anúncio (sem os parâmetros dinâmicos do Meta). */
export function urlAnuncioNeotecEmpresas(slug: string): string {
  const p = new URLSearchParams({
    utm_source: "meta",
    utm_medium: "paid_social",
    utm_campaign: CAMPANHA_NEOTEC_EMPRESAS,
    utm_content: slug,
  });
  return `${DOMINIO_SITE}${ROTA_FUNIL_NEOTEC_EMPRESAS}?${p.toString()}`;
}

/**
 * Parâmetros de URL do anúncio no Meta (campo "Parâmetros de URL"). O Meta
 * troca {{...}} pelos ids reais no clique; o site guarda junto com o lead.
 */
export const PARAMETROS_DINAMICOS_META = "campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}";
