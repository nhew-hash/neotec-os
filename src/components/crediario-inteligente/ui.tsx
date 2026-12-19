import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ROTULO_STATUS, type StatusAtendimento } from "@/services/crediario-inteligente/regras";

const TOM: Partial<Record<StatusAtendimento, string>> = {
  aprovado: "bg-success-soft text-success-text",
  contrato_assinado: "bg-success-soft text-success-text",
  venda_concluida: "bg-success-soft text-success-text",
  recusado: "bg-danger-soft text-danger",
  cancelado: "bg-secondary text-muted-foreground line-through",
  aguardando_autorizacao: "bg-warning-soft text-warning-text",
  analise_em_andamento: "bg-warning-soft text-warning-text",
  aparelho_encomendado: "bg-primary/10 text-primary",
  aparelho_recebido: "bg-primary/10 text-primary",
};

export function StatusBadge({ status }: { status: StatusAtendimento }) {
  return <span className={cn("inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TOM[status] ?? "bg-secondary text-foreground")}>{ROTULO_STATUS[status]}</span>;
}

export function Painel({ titulo, acao, children, className }: { titulo: string; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-4 shadow-sm", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Metrica({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: string; detalhe?: string; tom?: "bom" | "alerta" }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-3.5 shadow-sm">
      <span className="truncate text-xs font-medium text-muted-foreground">{rotulo}</span>
      <span className={cn("font-display text-xl font-semibold tabular-nums", tom === "bom" ? "text-success-text" : tom === "alerta" ? "text-danger" : "text-foreground")}>{valor}</span>
      {detalhe && <span className="truncate text-[11px] text-muted-foreground">{detalhe}</span>}
    </div>
  );
}
