import { PageHeader } from "@/components/ui/page-header";
import { listarEncomendasAction } from "@/services/encomenda/encomenda.actions";
import { EncomendaPanel } from "@/components/estoque/encomenda-panel";

export default async function EncomendaPage() {
  const resultado = await listarEncomendasAction();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Seminovos sob encomenda"
        description="Modelos que aparecem no site mesmo sem unidade: chegam em poucos dias, com preço base (a partir de)"
      />
      {resultado.success ? (
        <EncomendaPanel encomendas={resultado.data.encomendas} />
      ) : (
        <p className="text-sm text-danger">{resultado.error}</p>
      )}
    </div>
  );
}
