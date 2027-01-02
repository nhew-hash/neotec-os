"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITENS = [
  { href: "/crediario", rotulo: "Início", exato: true },
  { href: "/crediario/simulacao/nova", rotulo: "Nova simulação" },
  { href: "/crediario/atendimentos", rotulo: "Atendimentos" },
  { href: "/crediario/aparelhos", rotulo: "Aparelhos e condições" },
  { href: "/crediario/encomendas", rotulo: "Encomendas" },
  { href: "/crediario/financeiro", rotulo: "Financeiro", gestao: true },
  { href: "/crediario/relatorios", rotulo: "Relatórios", gestao: true },
];

/** Abas do Crediário Inteligente (rolam para o lado no celular). */
export function CiNav({ ehGestao }: { ehGestao: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Crediário" className="neotec-scroll-x -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      {ITENS.filter((i) => !i.gestao || ehGestao).map((i) => {
        const ativo = i.exato ? pathname === i.href : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}
            className={cn("flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium", ativo ? "bg-foreground text-background" : "bg-secondary text-foreground hover:bg-secondary/70")}>
            {i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
