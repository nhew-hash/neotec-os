import { PageHeader } from "@/components/ui/page-header";
import { listarEtiquetasComConversas } from "@/services/whatsapp/etiquetas.service";
import { listarEtapas } from "@/services/crm-pipeline/crm-pipeline.service";
import { EtiquetasWhatsappPanel } from "@/components/comunicacao/etiquetas-whatsapp-panel";

export default async function EtiquetasWhatsappPage() {
  const [{ etiquetas, porConversa }, etapas] = await Promise.all([
    listarEtiquetasComConversas().catch(() => ({ etiquetas: [], porConversa: {} as Record<string, string[]> })),
    listarEtapas().catch(() => []),
  ]);
  const contagem: Record<string, number> = {};
  for (const ids of Object.values(porConversa)) for (const id of ids) contagem[id] = (contagem[id] ?? 0) + 1;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Etiquetas do WhatsApp"
        description="As etiquetas do WhatsApp Business aparecem nas conversas da Comunicação e viram tags no card do cliente no CRM"
      />
      <EtiquetasWhatsappPanel etiquetas={etiquetas} etapas={etapas.map((e) => ({ id: e.id, nome: e.nome }))} contagem={contagem} />
    </div>
  );
}
