import Link from "next/link";
import { Plus, Cpu } from "lucide-react";
import { listarClientesNeonex } from "@/services/neonex/neonex.service";
import { QuadroNeonex } from "@/components/neonex/quadro-neonex";
import { garantirEquipeNeonex } from "./guarda";

export const revalidate = 0;

export default async function NeonexPage() {
  await garantirEquipeNeonex();
  const clientes = await listarClientesNeonex();
  const ativos = clientes.filter((c) => c.etapa !== "perdido").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-primary" />
          <div>
            <h1 className="font-display text-xl font-semibold text-foreground">Neonex</h1>
            <p className="text-sm text-muted-foreground">Clientes da Neonex, da 1ª call até a entrega · {ativos} em andamento</p>
          </div>
        </div>
        <Link href="/neonex/novo" className="flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
          <Plus className="h-4 w-4" />Novo cliente
        </Link>
      </div>
      <QuadroNeonex clientes={clientes} />
    </div>
  );
}
