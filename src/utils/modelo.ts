/** Categorias que são "aparelho" — perfume, acessório e peça não entram na busca de modelo. */
export const CATEGORIAS_APARELHO = new Set(["iphone", "android", "smartphone", "apple_watch", "ipad", "tablet", "mac", "audio", "eletronicos_mobilidade"]);

/** Normaliza pra comparar: sem acento, minúsculo, espaços simples. "IPhone  14" == "iphone 14". */
export function normalizarNomeModelo(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
