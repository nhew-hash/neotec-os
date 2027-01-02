"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { anotarNeonexAction } from "@/services/neonex/neonex.actions";
import type { HistoricoNeonex } from "@/services/neonex/neonex.service";
import { formatDateTime } from "@/utils";

export function HistoricoNeonexPainel({ clienteId, itens }: { clienteId: string; itens: HistoricoNeonex[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function anotar() {
    setErro(null);
    startTransition(async () => {
      const r = await anotarNeonexAction(clienteId, nota);
      if (!r.success) return setErro(r.error);
      setNota("");
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-foreground">Acompanhamento</h2>
      <Textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Ex.: mandei proposta, cliente pediu para ligar sexta" />
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={anotar} disabled={isPending || !nota.trim()}>
          {isPending ? "Salvando…" : "Anotar"}
        </Button>
        {erro && <p className="text-xs text-red-600">{erro}</p>}
      </div>
      <ol className="flex flex-col gap-3">
        {itens.map((h) => (
          <li key={h.id} className="border-l-2 border-primary/30 pl-3">
            <p className="text-sm text-foreground">{h.descricao}</p>
            <p className="text-[11px] text-muted-foreground">
              {formatDateTime(h.created_at)}
              {h.usuario?.nome ? ` · ${h.usuario.nome}` : ""}
            </p>
          </li>
        ))}
        {itens.length === 0 && <p className="text-xs text-muted-foreground">Nada registrado ainda.</p>}
      </ol>
    </section>
  );
}
