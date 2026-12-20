import { redirect } from "next/navigation";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { CARGOS_NEONEX } from "@/config/neonex";

/** Só a equipe interna abre as telas da Neonex (a RLS também barra os dados). */
export async function garantirEquipeNeonex() {
  const auth = await exigirCargo(CARGOS_NEONEX);
  if (!auth.permitido) redirect("/dashboard");
}
