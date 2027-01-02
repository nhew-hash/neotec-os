import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FichaNeonex } from "@/components/neonex/ficha-neonex";
import { garantirEquipeNeonex } from "../guarda";

export default async function NovoClienteNeonexPage() {
  await garantirEquipeNeonex();
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link href="/neonex" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />Neonex
      </Link>
      <h1 className="font-display text-xl font-semibold text-foreground">Novo cliente Neonex</h1>
      <FichaNeonex cliente={null} />
    </div>
  );
}
