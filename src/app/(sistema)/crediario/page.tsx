import Link from "next/link";
import { ArrowRight, ClipboardList, CreditCard, Plus, Settings, TrendingUp, Users, Wallet } from "lucide-react";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { buttonVariants } from "@/components/ui/button";
import { Metrica, Painel, StatusBadge } from "@/components/crediario-inteligente/ui";
import { calcularIndicadores, listarAtendimentos } from "@/services/crediario-inteligente/ci.service";
import { formatCurrency, formatDateTime } from "@/utils";

export const metadata = { title: "Crediário Inteligente" };
export const dynamic = "force-dynamic";

const ATALHOS = [
  { href: "/crediario/atendimentos?aba=andamento", rotulo: "Atendimentos em andamento" },
  { href: "/crediario/atendimentos?aba=analise", rotulo: "Análises de crédito" },
  { href: "/crediario/atendimentos?aba=aprovadas", rotulo: "Propostas aprovadas" },
  { href: "/crediario/atendimentos?aba=contratos", rotulo: "Contratos" },
  { href: "/crediario/aparelhos", rotulo: "Aparelhos e condições" },
  { href: "/crediario/encomendas", rotulo: "Aparelhos encomendados" },
  { href: "/crediario/atendimentos?aba=entregas", rotulo: "Entregas pendentes" },
];

export default async function CrediarioInteligentePage() {
  const auth = await exigirCargo(["admin", "gerente", "vendedor"]);
  const ehGestao = auth.permitido && (auth.cargo === "admin" || auth.cargo === "gerente");
  const [ind, recentes] = await Promise.all([calcularIndicadores(ehGestao), listarAtendimentos({ limite: 8 })]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Crediário Inteligente</h1>
          <p className="text-sm text-muted-foreground">Orçamento do cliente → aparelhos que cabem → análise → contrato → entrega.</p>
        </div>
        <Link href="/crediario/simulacao/nova" className={buttonVariants({ size: "lg" })}><Plus className="h-4 w-4" />Nova simulação</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Metrica rotulo="Simulações do mês" valor={String(ind.simulacoesMes)} />
        <Metrica rotulo="Clientes em análise" valor={String(ind.emAnalise)} />
        <Metrica rotulo="Aprovações" valor={String(ind.aprovacoes)} />
        <Metrica rotulo="Contratos assinados" valor={String(ind.contratosAssinados)} />
        <Metrica rotulo="Vendas concluídas" valor={String(ind.vendasConcluidas)} tom="bom" />
        <Metrica rotulo="Aguardando chegada" valor={String(ind.aguardandoChegada)} />
      </div>
      {ehGestao && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metrica rotulo="Capital investido" valor={formatCurrency(ind.capitalInvestido ?? 0)} detalhe="Custo real dos aparelhos contratados" />
          <Metrica rotulo="Capital recuperado" valor={formatCurrency(ind.capitalRecuperado ?? 0)} detalhe="Só valores confirmados" tom="bom" />
          <Metrica rotulo="Antecipado pelo banco" valor={formatCurrency(ind.antecipadoLiquido ?? 0)} detalhe="Líquido, já disponível" />
          <Metrica rotulo="A receber (previsto)" valor={formatCurrency(ind.aReceber ?? 0)} detalhe="Ainda não confirmado" />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Painel titulo="Atendimentos recentes" acao={<Link href="/crediario/atendimentos" className="text-xs font-medium text-primary hover:underline">Ver todos</Link>}>
          {recentes.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum atendimento ainda. Comece por “Nova simulação”.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentes.map((a) => (
                <li key={a.id}>
                  <Link href={`/crediario/atendimentos/${a.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:bg-secondary/40">
                    <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">nº {a.numero}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.cliente?.nome ?? "Cliente"}</span>
                    <span className="hidden truncate text-xs text-muted-foreground sm:inline">{a.aparelho_descricao ?? "Sem aparelho escolhido"}</span>
                    <StatusBadge status={a.status} />
                    <span className="w-full text-[11px] text-muted-foreground sm:w-auto">{formatDateTime(a.updated_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Painel>

        <div className="flex flex-col gap-4">
          <Painel titulo="Atalhos">
            <ul className="flex flex-col">
              {ATALHOS.map((a) => (
                <li key={a.href}><Link href={a.href} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-secondary">{a.rotulo}<ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden /></Link></li>
              ))}
            </ul>
          </Painel>
          <Painel titulo="Crediário próprio (anterior)">
            <p className="mb-2 text-xs text-muted-foreground">Ferramentas do crediário com score próprio continuam disponíveis.</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { href: "/crediario/carteira", rotulo: "Carteira", icone: Wallet },
                { href: "/crediario/propostas/nova", rotulo: "Análise (score)", icone: CreditCard },
                { href: "/crediario/pre-analises", rotulo: "Pré-análises do site", icone: ClipboardList },
                { href: "/crediario/fiadores", rotulo: "Fiadores", icone: Users },
                { href: "/crediario/risco", rotulo: "Risco", icone: TrendingUp },
                { href: "/crediario/configuracoes", rotulo: "Configurações", icone: Settings },
              ].map((l) => (
                <Link key={l.href} href={l.href} className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-secondary"><l.icone className="h-3.5 w-3.5" aria-hidden />{l.rotulo}</Link>
              ))}
            </div>
          </Painel>
        </div>
      </div>
    </div>
  );
}
