import { notFound } from "next/navigation";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { AcoesAtendimento, type AtendimentoTela } from "@/components/crediario-inteligente/atendimento-acoes";
import { Painel, StatusBadge } from "@/components/crediario-inteligente/ui";
import { FotosPeloCelular } from "@/components/celular/fotos-pelo-celular";
import { carregarFinanceiro, obterAtendimento } from "@/services/crediario-inteligente/ci.service";
import { mascararCpf, ROTULO_COMPOSICAO, type ComposicaoEntrada } from "@/services/crediario-inteligente/regras";
import { formatCurrency, formatDateTime } from "@/utils";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: unknown) => (v == null ? null : Number(v));

export default async function AtendimentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const auth = await exigirCargo(["admin", "gerente", "vendedor"]);
  const ehGestao = auth.permitido && (auth.cargo === "admin" || auth.cargo === "gerente");
  const dados = await obterAtendimento(id);
  if (!dados) notFound();
  const at = dados.atendimento;
  const fin = ehGestao ? (await carregarFinanceiro([id])).get(id) ?? { custo: null, recebimentos: [], recuperacao: null } : null;
  const cliente = at.cliente as { nome: string; whatsapp: string | null; cpf: string | null; cep: string | null; numero: string | null } | null;
  const usado = at.usado as Record<string, string | number | null> | null;
  const cond = at.condicao_snapshot as { entrada: number; parcelas: number; valor_parcela: number; vigente_desde?: string } | null;

  const tela: AtendimentoTela = {
    id: at.id, numero: Number(at.numero), status: at.status, modalidade: (at.modalidade as AtendimentoTela["modalidade"]) ?? null,
    temUsado: !!at.tem_usado, usadoImei: (usado?.imei as string) || null, entradaDinheiro: Number(at.entrada_dinheiro ?? 0), usadoValor: Number(at.usado_valor ?? 0),
    exigePrimeiraParcela: !!at.exige_primeira_parcela, condicao: cond, consentimentoAceito: !!at.consentimento_aceito_em, consentimentoRecusado: !!at.consentimento_recusado_em,
    parcelexResultado: (at.parcelex_resultado as string) ?? null, parcelexLimite: num(at.parcelex_limite), parcelexEntradaExigida: num(at.parcelex_entrada_exigida),
    neolocResultado: (at.neoloc_resultado as string) ?? null, contratoStatus: at.contrato_status as string, contratoReferencia: (at.contrato_referencia as string) ?? null,
    aparelhoSituacao: (at.aparelho_situacao as string) ?? null, fornecedor: (at.fornecedor as string) ?? null, pedidoEm: (at.pedido_em as string) ?? null, previsaoChegada: (at.previsao_chegada as string) ?? null,
    aparelhoRecebido: !!at.aparelho_recebido_em, usadoRecebido: !!at.usado_recebido_em, usadoDivergencia: (at.usado_divergencia as string) ?? null,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Atendimento nº {String(at.numero)} · {(at.vendedor as { nome: string } | null)?.nome ?? ""}</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{cliente?.nome ?? "Cliente"}</h1>
          <p className="text-sm text-muted-foreground">CPF {mascararCpf(cliente?.cpf)} · {cliente?.whatsapp ?? "sem WhatsApp"}</p>
        </div>
        <StatusBadge status={at.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-4">
          <Painel titulo="Proposta">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Item rotulo="Aparelho" valor={(at.aparelho_descricao as string) ?? "Ainda não escolhido"} />
              <Item rotulo="Modalidade" valor={at.modalidade === "neoloc" ? "NeoLoc" : at.modalidade === "parcelex" ? "Parcelex" : "—"} />
              <Item rotulo="Entrada em dinheiro/Pix" valor={formatCurrency(tela.entradaDinheiro)} />
              <Item rotulo="Aparelho usado" valor={tela.temUsado ? `${formatCurrency(tela.usadoValor)} (${[usado?.modelo, usado?.armazenamento].filter(Boolean).join(" ")})` : "Não"} />
              <Item rotulo="Composição" valor={at.composicao_entrada ? ROTULO_COMPOSICAO[at.composicao_entrada as ComposicaoEntrada] : "—"} />
              <Item rotulo="Paga por mês" valor={at.capacidade_mensal != null ? formatCurrency(Number(at.capacidade_mensal)) : "—"} />
              {cond && <Item rotulo="Condição NeoLoc (copiada na escolha)" valor={`Entrada ${formatCurrency(cond.entrada)} + ${cond.parcelas}x ${formatCurrency(cond.valor_parcela)}`} />}
              {tela.exigePrimeiraParcela && <Item rotulo="Regra da entrada" valor="Só usado: 1ª parcela obrigatória antes da retirada" />}
              {at.modalidade === "parcelex" && at.parcelex_resultado != null && (
                <Item rotulo="Parcelex" valor={`${String(at.parcelex_resultado)}${tela.parcelexLimite ? ` · limite ${formatCurrency(tela.parcelexLimite)}` : ""}${tela.parcelexEntradaExigida ? ` · entrada exigida ${formatCurrency(tela.parcelexEntradaExigida)}` : ""}${at.parcelex_parcelas ? ` · ${String(at.parcelex_parcelas)}x ${formatCurrency(Number(at.parcelex_valor_parcela ?? 0))}` : ""} (prot. ${String(at.parcelex_referencia ?? "—")})`} />
              )}
            </dl>
          </Painel>

          <AcoesAtendimento a={tela} ehGestao={ehGestao} financeiro={fin} />

          {tela.temUsado && (
            <Painel titulo="Fotos do aparelho usado">
              <FotosPeloCelular contextoTipo="crediario" contextoId={at.id} rotulo={`Usado — ${cliente?.nome ?? ""}`} />
            </Painel>
          )}
        </div>

        <Painel titulo="Linha do tempo">
          <ol className="flex flex-col gap-3">
            {dados.eventos.map((e) => (
              <li key={e.id} className="border-l-2 border-border pl-3">
                <p className="text-sm">{e.descricao}</p>
                <p className="text-[11px] text-muted-foreground">{formatDateTime(e.criado_em)} · {e.usuario?.nome ?? "Cliente (pelo link)"}</p>
              </li>
            ))}
          </ol>
        </Painel>
      </div>
    </div>
  );
}

function Item({ rotulo, valor }: { rotulo: string; valor: string }) {
  return <div><dt className="text-xs text-muted-foreground">{rotulo}</dt><dd className="font-medium">{valor}</dd></div>;
}
