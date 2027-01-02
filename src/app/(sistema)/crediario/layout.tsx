import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { CiNav } from "@/components/crediario-inteligente/ci-nav";

// Crédito e documentos de clientes: só a equipe comercial (técnico e caixa não acessam).
export default async function CrediarioLayout({ children }: { children: ReactNode }) {
  const auth = await exigirCargo(["admin", "gerente", "vendedor"]);
  if (!auth.permitido) redirect("/dashboard");
  return (
    <div className="flex flex-col gap-5">
      <CiNav ehGestao={auth.cargo === "admin" || auth.cargo === "gerente"} />
      {children}
    </div>
  );
}
