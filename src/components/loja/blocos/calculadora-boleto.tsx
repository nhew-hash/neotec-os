"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatarReais, modelosDestaque } from "@/config/boleto";
import { useTabelaPlano } from "../plano-mensal-context";

/** Card "Quanto fica a parcela?" da página principal: troca o modelo e leva pro simulador. */
export function CalculadoraBoleto({ fotos, titulo, entregues }: { fotos: Record<string, string>; titulo: string; entregues: string }) {
  const destaque = modelosDestaque(useTabelaPlano());
  const [valor, setValor] = useState<string>(destaque[1]?.valor ?? destaque[0]?.valor ?? "");
  const m = destaque.find((x) => x.valor === valor) ?? destaque[0];
  if (!m) return null; // sem tabela do Crediário, o card some em vez de mostrar valor inventado

  return (
    <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#0E2A47] to-[#0a1c33] p-6 text-white shadow-2xl sm:p-10">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-[#8EDB2C]/20" aria-hidden />
      <div className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-[#0B6FD8]/30 blur-3xl" aria-hidden />
      <div className="relative grid items-center gap-6 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8EDB2C]">iPhone seminovo no boleto</p>
          <h2 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{titulo}</h2>
          <p className="mt-4 text-sm text-white/70">{m.rotulo} · {m.parcelas}x de</p>
          <p className="font-display text-5xl font-bold tracking-tight sm:text-6xl">{formatarReais(m.parcela)}<span className="text-lg font-medium text-white/70">/mês</span></p>
          <p className="mt-1 text-sm text-white/60">+ caução de {formatarReais(m.caucao)} (seu iPhone usado pode entrar no caução)</p>
          <div className="mt-6 grid max-w-md grid-cols-3 gap-2">
            {destaque.map(({ valor: v, rotulo }) => (
              <button key={v} type="button" onClick={() => setValor(v)} aria-pressed={m.valor === v}
                className={cn("rounded-2xl px-2 py-3 text-xs font-bold transition sm:text-sm", m.valor === v ? "bg-white text-[#0E2A47]" : "bg-white/10 text-white hover:bg-white/15")}>
                {rotulo.replace("iPhone ", "")}
              </button>
            ))}
          </div>
          <Link href={`/iphone-boleto?modelo=${m.valor}`}
            className="mt-4 flex h-14 max-w-md items-center justify-between rounded-full bg-gradient-to-r from-[#8EDB2C] to-[#6cc21a] pl-6 pr-2 font-bold text-[#0E2A47] shadow-[0_12px_30px_-10px_rgba(142,219,44,0.8)] transition hover:brightness-105">
            Simular agora
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E2A47] text-[#8EDB2C]"><ArrowRight className="h-5 w-5" aria-hidden /></span>
          </Link>
          <p className="mt-4 flex items-center gap-2 text-sm text-white/75"><BadgeCheck className="h-5 w-5 text-[#8EDB2C]" aria-hidden /><strong className="text-white">{entregues}</strong> aparelhos entregues</p>
        </div>
        {fotos[m.valor] && (
          <div key={m.valor} className="funil-entrada mx-auto hidden aspect-square w-full max-w-xs items-center justify-center rounded-[28px] bg-white p-6 shadow-2xl sm:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fotos[m.valor]} alt={m.rotulo} className="h-full w-full object-contain" />
          </div>
        )}
      </div>
    </div>
  );
}
