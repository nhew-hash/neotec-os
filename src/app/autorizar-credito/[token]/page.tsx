import { notFound } from "next/navigation";
import { dadosAutorizacaoPublica } from "@/services/crediario-inteligente/ci.actions";
import { AutorizarCredito } from "./autorizar";

export const metadata = { title: "Autorização de análise de crédito — Neotec", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Página pública (sem login): o cliente confirma os dados e autoriza a consulta de crédito. */
export default async function AutorizarCreditoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const dados = await dadosAutorizacaoPublica(token);
  if (!dados) notFound();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 bg-white px-4 py-8 text-slate-900">
      <p className="text-sm font-semibold tracking-wide">NEOTEC</p>
      <h1 className="text-2xl font-semibold">Autorização para análise de crédito</h1>
      {dados.cancelado ? <p className="text-slate-600">Este atendimento foi encerrado. Fale com a Neotec.</p> : (
        <AutorizarCredito token={token} primeiroNome={dados.primeiroNome} aparelho={dados.aparelho} aceitoInicial={dados.aceito} recusadoInicial={dados.recusado} texto={dados.texto} versao={dados.versao} />
      )}
    </main>
  );
}
