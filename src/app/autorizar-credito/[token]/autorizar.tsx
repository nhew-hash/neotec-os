"use client";

import { useState, useTransition } from "react";
import { responderAutorizacaoAction } from "@/services/crediario-inteligente/ci.actions";

export function AutorizarCredito({ token, primeiroNome, aparelho, aceitoInicial, recusadoInicial, texto, versao }: {
  token: string; primeiroNome: string; aparelho: string | null; aceitoInicial: boolean; recusadoInicial: boolean; texto: string[]; versao: string;
}) {
  const [cpf, setCpf] = useState("");
  const [li, setLi] = useState(false);
  const [estado, setEstado] = useState<"aceito" | "recusado" | null>(aceitoInicial ? "aceito" : recusadoInicial ? "recusado" : null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  function responder(aceita: boolean) {
    setErro(null);
    start(async () => {
      const r = await responderAutorizacaoAction(token, { aceita, cpfInicio: cpf });
      if (!r.success) return setErro(r.error);
      setEstado(r.data.aceito ? "aceito" : "recusado");
    });
  }

  if (estado === "aceito") return <p className="rounded-xl bg-green-50 p-4 text-green-800">Obrigado{primeiroNome ? `, ${primeiroNome}` : ""}! Sua autorização foi registrada. A Neotec vai seguir com a análise e falar com você.</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-slate-700">Olá{primeiroNome ? `, ${primeiroNome}` : ""}! {aparelho ? <>Para seguir com a proposta do <strong>{aparelho}</strong>, </> : "Para seguir com a sua proposta, "}precisamos da sua autorização.</p>
      {estado === "recusado" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Você não autorizou. Se mudar de ideia, pode autorizar abaixo.</p>}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 text-sm text-slate-700">
        {texto.map((t) => <p key={t}>{t}</p>)}
        <p className="text-xs text-slate-400">Versão do texto: {versao}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Para confirmar que é você, digite os 3 primeiros números do seu CPF
        <input value={cpf} onChange={(e) => setCpf(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className="h-12 rounded-lg border border-slate-300 px-3 text-base" style={{ fontSize: 16 }} />
      </label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} className="mt-1 h-4 w-4" />Li e concordo com a autorização acima.</label>
      {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}
      <button type="button" disabled={pendente || !li || cpf.length !== 3} onClick={() => responder(true)} className="h-12 rounded-lg bg-slate-900 text-base font-semibold text-white disabled:opacity-40">{pendente ? "Enviando…" : "Autorizo a análise"}</button>
      <button type="button" disabled={pendente} onClick={() => responder(false)} className="h-11 rounded-lg text-sm font-medium text-slate-600">Não autorizo</button>
    </div>
  );
}
