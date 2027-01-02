"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import { baterPontoAction } from "@/services/equipe/ponto.actions";

export function BotaoBaterPonto({ rotulo, previsto }: { rotulo: string; previsto: string | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  function bater() {
    setErro(null);
    setOk(null);
    startTransition(async () => {
      const r = await baterPontoAction();
      if (!r.success) setErro(r.error);
      else {
        setOk(r.data.mensagem);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={bater}
        disabled={isPending}
        className="flex w-full flex-col items-center gap-1 rounded-2xl bg-primary px-4 py-6 text-primary-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-60"
      >
        <Fingerprint className="h-8 w-8" />
        <span className="text-lg font-semibold">{isPending ? "Registrando..." : `Bater ponto: ${rotulo}`}</span>
        {previsto && <span className="text-xs opacity-80">Horário: {previsto}</span>}
      </button>
      {ok && <p className="text-sm font-medium text-emerald-600">Ponto batido: {ok}</p>}
      {erro && <p className="text-sm text-red-600">{erro}</p>}
    </div>
  );
}
