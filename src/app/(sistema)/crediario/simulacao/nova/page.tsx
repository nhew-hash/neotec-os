import { NovaSimulacao, type RetomadaSimulacao } from "@/components/crediario-inteligente/nova-simulacao";
import { carregarCatalogo, obterAtendimento } from "@/services/crediario-inteligente/ci.service";

export const metadata = { title: "Nova simulação" };
export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function NovaSimulacaoPage({ searchParams }: { searchParams: Promise<{ atendimento?: string }> }) {
  const { atendimento } = await searchParams;
  const [catalogo, existente] = await Promise.all([
    carregarCatalogo(),
    atendimento && uuid.test(atendimento) ? obterAtendimento(atendimento) : Promise.resolve(null),
  ]);
  let retomada: RetomadaSimulacao | null = null;
  if (existente) {
    const a = existente.atendimento;
    const cliente = a.cliente as { nome: string } | null;
    retomada = {
      id: a.id, clienteNome: cliente?.nome ?? "", entradaDinheiro: Number(a.entrada_dinheiro ?? 0), temUsado: !!a.tem_usado,
      usado: (a.usado as RetomadaSimulacao["usado"]) ?? null, usadoValor: Number(a.usado_valor ?? 0), capacidadeMensal: a.capacidade_mensal != null ? Number(a.capacidade_mensal) : null,
    };
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Nova simulação</h1>
        <p className="text-sm text-muted-foreground">Primeiro o orçamento do cliente; os aparelhos vêm depois, de acordo com o que cabe.</p>
      </div>
      <NovaSimulacao aparelhos={catalogo.aparelhos} condicoes={catalogo.condicoes} retomada={retomada} />
    </div>
  );
}
