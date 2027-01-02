"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ETAPAS_NEONEX, proximoCompromisso, rotuloFaixa, type ClienteNeonex } from "@/config/neonex";
import { moverEtapaNeonexAction } from "@/services/neonex/neonex.actions";
import { formatDateTime } from "@/utils";

const COR_ETAPA: Record<string, string> = {
  novo: "bg-slate-400",
  call_marcada: "bg-blue-500",
  call_nhew: "bg-violet-500",
  visita_integracao: "bg-amber-500",
  entrega: "bg-emerald-500",
  perdido: "bg-red-400",
};

function CardCliente({ cliente }: { cliente: ClienteNeonex }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const compromisso = proximoCompromisso(cliente);
  const faixa = rotuloFaixa(cliente.faixa_orcamento);

  function mover(etapa: string) {
    setErro(null);
    startTransition(async () => {
      const r = await moverEtapaNeonexAction(cliente.id, etapa);
      if (!r.success) setErro(r.error);
      else router.refresh();
    });
  }

  return (
    <div className={`rounded-xl border border-black/[0.06] bg-white p-3 shadow-sm ${isPending ? "opacity-60" : ""}`}>
      <Link href={`/neonex/${cliente.id}`} className="block">
        <p className="text-sm font-semibold text-foreground hover:text-primary">{cliente.nome}</p>
        {(cliente.empresa || cliente.ramo) && (
          <p className="mt-0.5 text-xs text-muted-foreground">{[cliente.empresa, cliente.ramo].filter(Boolean).join(" · ")}</p>
        )}
        {compromisso && (
          <p className="mt-2 flex items-center gap-1 text-xs font-medium text-foreground">
            <CalendarClock className="h-3.5 w-3.5 text-primary" />
            {compromisso.rotulo}: {formatDateTime(compromisso.data)}
          </p>
        )}
        {faixa && <p className="mt-1 text-[11px] text-muted-foreground">R$ 2 a 4 mil: {faixa}</p>}
        {cliente.etapa === "perdido" && cliente.motivo_perda && <p className="mt-1 text-[11px] text-red-600">{cliente.motivo_perda}</p>}
      </Link>
      <select
        aria-label={`Mover ${cliente.nome} de etapa`}
        value={cliente.etapa}
        disabled={isPending}
        onChange={(e) => mover(e.target.value)}
        className="mt-2 w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
      >
        {ETAPAS_NEONEX.map((e) => (
          <option key={e.id} value={e.id}>
            {e.label}
          </option>
        ))}
      </select>
      {erro && <p className="mt-1 text-[11px] text-red-600">{erro}</p>}
    </div>
  );
}

export function QuadroNeonex({ clientes }: { clientes: ClienteNeonex[] }) {
  const [busca, setBusca] = useState("");

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) => [c.nome, c.empresa, c.ramo, c.telefone, c.cidade].some((v) => v?.toLowerCase().includes(q)));
  }, [clientes, busca]);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, empresa, ramo…" className="pl-8" />
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {ETAPAS_NEONEX.map((etapa) => {
          const lista = filtrados.filter((c) => c.etapa === etapa.id);
          return (
            <section key={etapa.id} className="flex w-64 shrink-0 flex-col gap-2 rounded-2xl bg-secondary/40 p-2">
              <header className="flex items-center justify-between px-1 pt-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${COR_ETAPA[etapa.id]}`} />
                  <h2 className="text-sm font-semibold text-foreground">{etapa.label}</h2>
                </div>
                <span className="text-xs text-muted-foreground">{lista.length}</span>
              </header>
              <p className="px-1 text-[11px] text-muted-foreground">{etapa.descricao}</p>
              {lista.map((c) => (
                <CardCliente key={c.id} cliente={c} />
              ))}
              {lista.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted-foreground">Ninguém aqui</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
