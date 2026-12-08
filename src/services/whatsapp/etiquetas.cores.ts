/** Tipos e cores das etiquetas do WhatsApp Business — sem dependência de servidor (usado na tela). */

export interface EtiquetaWhatsapp {
  id: string;
  externo_id: string;
  nome: string;
  cor: number;
  ativa: boolean;
  crm_tag_id: string | null;
  crm_etapa_id: string | null;
}

/** As 20 cores do WhatsApp Business, na ordem do índice que ele usa. */
export const CORES_ETIQUETA_WHATSAPP = [
  "#FF9485", "#64C4FF", "#FFD429", "#DFAEF0", "#99B6C1", "#55CCB3", "#FF9DFF", "#D3A91D", "#6D7CCE", "#D7E752",
  "#00D0E2", "#FFC5C7", "#93CEAC", "#F74848", "#00A0F2", "#83E422", "#FFAF04", "#B5EBFF", "#9BA6FF", "#9368CF",
];
export function corEtiqueta(indice: number): string {
  return CORES_ETIQUETA_WHATSAPP[((indice % 20) + 20) % 20];
}

