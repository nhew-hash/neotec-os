import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { obterClienteNeonex, listarHistoricoNeonex } from "@/services/neonex/neonex.service";
import { FichaNeonex } from "@/components/neonex/ficha-neonex";
import { HistoricoNeonexPainel } from "@/components/neonex/historico-neonex";
import { rotuloEtapa } from "@/config/neonex";
import { garantirEquipeNeonex } from "../guarda";

export const revalidate = 0;

export default async function ClienteNeonexPage({ params }: { params: Promise<{ id: string }> }) {
  await garantirEquipeNeonex();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [cliente, historico] = await Promise.all([obterClienteNeonex(id), listarHistoricoNeonex(id)]);
  if (!cliente) notFound();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <Link href="/neonex" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />Neonex
      </Link>
      <div>
        <h1 className="font-display text-xl font-semibold text-foreground">{cliente.nome}</h1>
        <p className="text-sm text-muted-foreground">{[cliente.empresa, cliente.ramo, rotuloEtapa(cliente.etapa)].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <FichaNeonex cliente={cliente} />
        <HistoricoNeonexPainel clienteId={cliente.id} itens={historico} />
      </div>
    </div>
  );
}
