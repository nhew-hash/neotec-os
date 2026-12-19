"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink, Loader2, Send } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils";
import { paraFormatoInternacionalBR } from "@/utils/telefone";
import {
  adicionarRecebimentoAction, atualizarContratoAction, atualizarEncomendaAction, cancelarAtendimentoAction, confirmarRecebimentoAction,
  conferirUsadoAction, decidirNeolocAction, entregarAction, mudarEtapaAction, pedirAutorizacaoAction, reavaliarUsadoAction,
  registrarParcelexAction, salvarCustoRealAction,
} from "@/services/crediario-inteligente/ci.actions";
import { entradaParcelex, ROTULO_RECUPERACAO, ROTULO_STATUS, type ClasseRecuperacao, type StatusAtendimento } from "@/services/crediario-inteligente/regras";

export type AtendimentoTela = {
  id: string;
  numero: number;
  status: StatusAtendimento;
  modalidade: "neoloc" | "parcelex" | null;
  temUsado: boolean;
  usadoImei: string | null;
  entradaDinheiro: number;
  usadoValor: number;
  exigePrimeiraParcela: boolean;
  condicao: { entrada: number; parcelas: number; valor_parcela: number } | null;
  consentimentoAceito: boolean;
  consentimentoRecusado: boolean;
  parcelexResultado: string | null;
  parcelexLimite: number | null;
  parcelexEntradaExigida: number | null;
  neolocResultado: string | null;
  contratoStatus: string;
  contratoReferencia: string | null;
  aparelhoSituacao: string | null;
  fornecedor: string | null;
  pedidoEm: string | null;
  previsaoChegada: string | null;
  aparelhoRecebido: boolean;
  usadoRecebido: boolean;
  usadoDivergencia: string | null;
};

type Financeiro = {
  custo: number | null;
  recebimentos: { id: string; natureza: string; valor_bruto: number; taxa: number; previsto_para: string | null; confirmado: boolean }[];
  recuperacao: { recebido: number; previsto: number; falta: number; percentual: number; classe: ClasseRecuperacao; faltaSePrevistoEntrar: number } | null;
} | null;

const NATUREZA: Record<string, string> = { entrada_dinheiro: "Entrada em dinheiro/Pix", primeira_parcela: "1ª parcela", parcela: "Parcela", antecipacao: "Antecipação bancária", outro: "Outro" };

function useAcao() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  function executar(fn: () => Promise<{ success: boolean; error?: string }>, sucesso?: string) {
    setErro(null); setOk(null);
    start(async () => {
      const r = await fn();
      if (!r.success) return setErro(r.error ?? "Não foi possível concluir.");
      if (sucesso) setOk(sucesso);
      router.refresh();
    });
  }
  return { erro, ok, pendente, executar, setErro };
}

function Mensagens({ erro, ok }: { erro: string | null; ok: string | null }) {
  return <>
    {erro && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{erro}</p>}
    {ok && <p role="status" className="rounded-md bg-success-soft px-3 py-2 text-sm text-success-text">{ok}</p>}
  </>;
}

function Bloco({ titulo, children, destaque }: { titulo: string; children: ReactNode; destaque?: boolean }) {
  return (
    <section className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm", destaque ? "border-primary/40" : "border-border")}>
      <h2 className="text-sm font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

const ANTES_ANALISE: StatusAtendimento[] = ["atendimento_iniciado", "cadastro_incompleto", "aguardando_escolha_proposta", "simulacao_concluida"];

/** Próximo passo do atendimento, conforme a etapa. */
export function AcoesAtendimento({ a, ehGestao, financeiro }: { a: AtendimentoTela; ehGestao: boolean; financeiro: Financeiro }) {
  const encerrado = a.status === "cancelado" || a.status === "venda_concluida" || a.status === "recusado";
  const aprovado = a.parcelexResultado === "aprovado" || a.neolocResultado === "aprovado";
  return (
    <div className="flex flex-col gap-4">
      {!encerrado && ANTES_ANALISE.includes(a.status) && <PassoSimulacao a={a} />}
      {!encerrado && !aprovado && a.modalidade && (a.status === "simulacao_concluida" || a.status === "aguardando_autorizacao" || a.status === "analise_em_andamento") && <PassoAutorizacao a={a} />}
      {!encerrado && !aprovado && a.consentimentoAceito && a.modalidade === "parcelex" && <PassoParcelex a={a} />}
      {!encerrado && !aprovado && a.consentimentoAceito && a.modalidade === "neoloc" && <PassoNeoloc a={a} ehGestao={ehGestao} />}
      {aprovado && a.status !== "cancelado" && <PassoContrato a={a} />}
      {aprovado && a.status !== "cancelado" && <PassoAparelho a={a} />}
      {aprovado && a.temUsado && a.status !== "cancelado" && <PassoUsado a={a} />}
      {aprovado && !encerrado && <PassoEntrega a={a} />}
      {ehGestao && a.status !== "cancelado" && <PainelFinanceiro a={a} financeiro={financeiro} />}
      {!encerrado && <PassoEtapa a={a} />}
    </div>
  );
}

function PassoSimulacao({ a }: { a: AtendimentoTela }) {
  return (
    <Bloco titulo="Próximo passo: escolher a proposta" destaque>
      <p className="text-sm text-muted-foreground">{a.modalidade ? "Proposta escolhida. Se quiser trocar, volte à escada de upgrade." : "Informe o orçamento e escolha o aparelho na escada de upgrade."}</p>
      <a href={`/crediario/simulacao/nova?atendimento=${a.id}`} className={buttonVariants({ variant: a.modalidade ? "outline" : "default" })}>{a.modalidade ? "Mudar proposta" : "Continuar a simulação"}</a>
    </Bloco>
  );
}

function PassoAutorizacao({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar, setErro } = useAcao();
  const [link, setLink] = useState<{ link: string; mensagem: string; whatsapp: string | null } | null>(null);
  const [copiado, setCopiado] = useState(false);
  if (a.consentimentoAceito) return (
    <Bloco titulo="Autorização do cliente"><p className="flex items-center gap-1.5 text-sm text-success-text"><Check className="h-4 w-4" aria-hidden />O cliente autorizou a análise de crédito pelo link.</p></Bloco>
  );
  return (
    <Bloco titulo="Próximo passo: autorização do cliente (LGPD)" destaque>
      <p className="text-sm text-muted-foreground">O cliente confirma os dados e autoriza a consulta de crédito pelo celular. Sem isso a análise não começa.</p>
      {a.consentimentoRecusado && <p className="text-sm font-medium text-danger">O cliente recusou a autorização pelo link.</p>}
      {!link ? (
        <Button type="button" disabled={pendente} onClick={() => executar(async () => { const r = await pedirAutorizacaoAction(a.id); if (r.success) setLink(r.data); return r; })}>
          {pendente && <Loader2 className="h-4 w-4 animate-spin" />}Gerar link para o cliente
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          <Input value={link.link} readOnly aria-label="Link de autorização" />
          <div className="flex flex-wrap gap-2">
            {link.whatsapp && (
              <a href={`https://wa.me/${paraFormatoInternacionalBR(link.whatsapp)}?text=${encodeURIComponent(link.mensagem)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({})}><Send className="h-4 w-4" />Mandar pelo WhatsApp</a>
            )}
            <Button type="button" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(link.mensagem); setCopiado(true); } catch { setErro("Não consegui copiar. Selecione o link acima."); } }}>
              {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copiado ? "Copiado" : "Copiar mensagem"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Esta tela atualiza sozinha quando você recarregar depois que o cliente responder.</p>
        </div>
      )}
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoParcelex({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [f, setF] = useState({ resultado: a.parcelexResultado ?? "", limite: a.parcelexLimite ? String(a.parcelexLimite) : "", entrada: a.parcelexEntradaExigida ? String(a.parcelexEntradaExigida) : "", parcelas: "", valorParcela: "", referencia: "", observacao: "" });
  const num = (v: string) => (v ? Number(v.replace(",", ".")) : null);
  const entradaCalc = f.resultado === "aprovado" ? entradaParcelex({ resultado: "aprovado", limite: num(f.limite), entradaExigida: num(f.entrada) }, a.condicao?.entrada ?? null) : null;
  return (
    <Bloco titulo="Análise Parcelex: registrar o retorno da plataforma" destaque>
      <p className="text-xs text-muted-foreground">Ainda não há integração automática com a Parcelex neste sistema (falta API e credencial). Consulte na plataforma e registre aqui o retorno real, com o protocolo. Fica registrado quem registrou e quando.</p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Resultado *</span>
          <select value={f.resultado} onChange={(e) => setF({ ...f, resultado: e.target.value })} className="h-10 rounded-md border border-input bg-background px-2 text-sm">
            <option value="">Escolha…</option><option value="aprovado">Aprovado</option><option value="recusado">Recusado</option><option value="pendente">Pendente</option>
          </select></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Protocolo/nº na Parcelex *</span><Input value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Limite aprovado</span><Input value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} inputMode="decimal" placeholder="R$" /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Entrada exigida pela Parcelex</span><Input value={f.entrada} onChange={(e) => setF({ ...f, entrada: e.target.value })} inputMode="decimal" placeholder="0 = sem entrada" /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Parcelas</span><Input value={f.parcelas} onChange={(e) => setF({ ...f, parcelas: e.target.value })} inputMode="numeric" /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Valor da parcela</span><Input value={f.valorParcela} onChange={(e) => setF({ ...f, valorParcela: e.target.value })} inputMode="decimal" /></label>
        <label className="flex flex-col gap-1.5 md:col-span-3"><span className="text-sm font-medium">Observação</span><Input value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></label>
      </div>
      {entradaCalc && (
        <p className="rounded-md bg-secondary px-3 py-2 text-sm">
          {entradaCalc.origem === "parcelex" ? `Entrada exigida pela Parcelex: ${formatCurrency(entradaCalc.valor)} (vale a dela).` : entradaCalc.origem === "neotec" ? `Parcelex sem entrada: a Neotec pode aplicar a entrada comercial de ${formatCurrency(entradaCalc.valor)}, se couber no limite e no contrato.` : "Sem entrada."}
        </p>
      )}
      <Button type="button" disabled={pendente || !f.resultado} onClick={() => executar(() => registrarParcelexAction(a.id, {
        resultado: f.resultado, limite: num(f.limite), entradaExigida: num(f.entrada), parcelas: f.parcelas ? Number(f.parcelas) : null, valorParcela: num(f.valorParcela), referencia: f.referencia, observacao: f.observacao || undefined,
      }), "Retorno registrado.")}>{pendente && <Loader2 className="h-4 w-4 animate-spin" />}Registrar retorno</Button>
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoNeoloc({ a, ehGestao }: { a: AtendimentoTela; ehGestao: boolean }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [motivo, setMotivo] = useState("");
  return (
    <Bloco titulo="Análise NeoLoc" destaque>
      {!ehGestao ? <p className="text-sm text-muted-foreground">Aguardando a decisão da gerência.</p> : (
        <>
          <p className="text-sm text-muted-foreground">Decisão da gerência para a contratação NeoLoc.</p>
          <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo / observação (obrigatório para recusar)" rows={2} />
          <div className="flex gap-2">
            <Button type="button" disabled={pendente} onClick={() => executar(() => decidirNeolocAction(a.id, { aprovar: true, motivo }), "Aprovado.")}>Aprovar</Button>
            <Button type="button" variant="destructive" disabled={pendente} onClick={() => executar(() => decidirNeolocAction(a.id, { aprovar: false, motivo }), "Recusado.")}>Recusar</Button>
          </div>
        </>
      )}
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoContrato({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [ref, setRef] = useState(a.contratoReferencia ?? "");
  const [url, setUrl] = useState("");
  return (
    <Bloco titulo="Contrato">
      <p className="text-sm">Situação: <strong>{a.contratoStatus === "nao_gerado" ? "ainda não gerado" : a.contratoStatus === "enviado" ? "enviado para assinatura" : a.contratoStatus === "assinado" ? "assinado" : "cliente não assinou"}</strong></p>
      {a.exigePrimeiraParcela && <p className="text-sm font-medium text-warning-text">Entrada só com usado: a 1ª parcela precisa estar paga (confirmada no financeiro) para concluir.</p>}
      {a.contratoStatus !== "assinado" && (
        <>
          <p className="text-xs text-muted-foreground">Gere o contrato no módulo Contratos ou na plataforma de assinatura e registre aqui. A entrega só é liberada com o contrato assinado.</p>
          <div className="grid gap-2 md:grid-cols-2">
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Identificador do contrato" aria-label="Identificador do contrato" />
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link do documento (opcional)" aria-label="Link do documento" />
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/contratos/novo" target="_blank" rel="noopener" className={buttonVariants({ variant: "ghost" })}><ExternalLink className="h-4 w-4" />Abrir Contratos</a>
            {a.contratoStatus === "nao_gerado" && <Button type="button" variant="outline" disabled={pendente} onClick={() => executar(() => atualizarContratoAction(a.id, { status: "enviado", referencia: ref, documentoUrl: url }), "Marcado como enviado.")}>Enviado para assinatura</Button>}
            <Button type="button" disabled={pendente} onClick={() => executar(() => atualizarContratoAction(a.id, { status: "assinado", referencia: ref, documentoUrl: url }), "Contrato assinado registrado.")}>Contrato assinado</Button>
            <Button type="button" variant="ghost" disabled={pendente} onClick={() => executar(() => atualizarContratoAction(a.id, { status: "recusado", referencia: ref }), "Registrado.")}>Cliente não assinou</Button>
          </div>
        </>
      )}
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoAparelho({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [f, setF] = useState({ situacao: a.aparelhoSituacao ?? "aguardando_fornecedor", fornecedor: a.fornecedor ?? "", pedidoEm: a.pedidoEm ?? "", previsao: a.previsaoChegada ?? "", obs: "" });
  if (a.aparelhoSituacao === "entregue") return <Bloco titulo="Aparelho novo"><p className="text-sm text-success-text">Entregue ao cliente.</p></Bloco>;
  return (
    <Bloco titulo="Aparelho novo: estoque e encomenda">
      <p className="text-xs text-muted-foreground">Prazo: mesmo dia se houver em estoque; até 2 dias úteis quando o fornecedor confirmar. Não prometa prazo sem confirmação.</p>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Situação</span>
          <select value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value })} className="h-10 rounded-md border border-input bg-background px-2 text-sm">
            <option value="em_estoque">Em estoque</option><option value="reservado">Reservado</option><option value="aguardando_fornecedor">Aguardando fornecedor</option><option value="encomendado">Encomendado</option><option value="recebido">Chegou na loja</option>
          </select></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Fornecedor</span><Input value={f.fornecedor} onChange={(e) => setF({ ...f, fornecedor: e.target.value })} /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Data do pedido</span><Input type="date" value={f.pedidoEm} onChange={(e) => setF({ ...f, pedidoEm: e.target.value })} /></label>
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Previsão de chegada</span><Input type="date" value={f.previsao} onChange={(e) => setF({ ...f, previsao: e.target.value })} /></label>
        <label className="flex flex-col gap-1.5 md:col-span-2"><span className="text-sm font-medium">Observações</span><Input value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} /></label>
      </div>
      <Button type="button" className="w-fit" disabled={pendente} onClick={() => executar(() => atualizarEncomendaAction(a.id, { situacao: f.situacao, fornecedor: f.fornecedor, pedidoEm: f.pedidoEm, previsaoChegada: f.previsao, observacao: f.obs }), f.situacao === "recebido" ? "Chegada registrada; o vendedor foi avisado." : "Atualizado.")}>Salvar</Button>
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoUsado({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [imei, setImei] = useState("");
  const [div, setDiv] = useState("");
  const [novoValor, setNovoValor] = useState("");
  const [concorda, setConcorda] = useState(false);
  if (a.usadoRecebido) return <Bloco titulo="Aparelho usado"><p className="text-sm text-success-text">Conferido e recebido na loja.</p></Bloco>;
  return (
    <Bloco titulo="Aparelho usado: conferência na entrega">
      <p className="text-xs text-muted-foreground">O usado só é recebido na conferência física: IMEI, estado físico e funcional iguais à avaliação ({formatCurrency(a.usadoValor)}).</p>
      {a.usadoDivergencia ? (
        <div className="flex flex-col gap-2">
          <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-text">Divergência registrada: {a.usadoDivergencia}. Faça nova avaliação e combine com o cliente.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input value={novoValor} onChange={(e) => setNovoValor(e.target.value)} placeholder="Novo valor do usado" inputMode="decimal" className="w-48" aria-label="Novo valor do usado" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={concorda} onChange={(e) => setConcorda(e.target.checked)} />O cliente concordou com o novo valor</label>
            <Button type="button" disabled={pendente} onClick={() => executar(() => reavaliarUsadoAction(a.id, { novoValor: Number(novoValor.replace(",", ".")), clienteConcordou: concorda }), "Reavaliado e recebido.")}>Salvar reavaliação</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Input value={imei} onChange={(e) => setImei(e.target.value)} placeholder={a.usadoImei ? `IMEI conferido (avaliado: …${a.usadoImei.slice(-4)})` : "IMEI conferido"} inputMode="numeric" aria-label="IMEI conferido" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pendente} onClick={() => executar(() => conferirUsadoAction(a.id, { imei, confere: true }), "Usado recebido.")}>Confere com a avaliação: receber</Button>
          </div>
          <Textarea value={div} onChange={(e) => setDiv(e.target.value)} placeholder="Se algo não confere, descreva (tela, bateria, IMEI…)" rows={2} />
          <Button type="button" variant="outline" className="w-fit" disabled={pendente || !div.trim()} onClick={() => executar(() => conferirUsadoAction(a.id, { imei, confere: false, divergencia: div }), "Divergência registrada.")}>Registrar divergência</Button>
        </div>
      )}
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PassoEntrega({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [termo, setTermo] = useState(false);
  const faltas = [
    a.contratoStatus !== "assinado" && "contrato assinado",
    !a.aparelhoRecebido && "aparelho novo na loja",
    a.temUsado && !a.usadoRecebido && "usado conferido",
    a.exigePrimeiraParcela && "1ª parcela confirmada",
  ].filter(Boolean) as string[];
  return (
    <Bloco titulo="Entregar ao cliente">
      <p className="text-xs text-muted-foreground">Exigido antes de entregar: contrato assinado, aparelho na loja{a.temUsado ? ", usado conferido" : ""}{a.exigePrimeiraParcela ? " e 1ª parcela paga" : ""}. O sistema confere tudo ao concluir.</p>
      {faltas.length > 0 && <p className="text-sm text-warning-text">Ainda falta: {faltas.join(", ")}.</p>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={termo} onChange={(e) => setTermo(e.target.checked)} />O cliente assinou o termo de entrega</label>
      <Button type="button" className="w-fit" disabled={pendente} onClick={() => executar(() => entregarAction(a.id, { termoAssinado: termo }), "Venda concluída.")}>Concluir entrega</Button>
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

function PainelFinanceiro({ a, financeiro }: { a: AtendimentoTela; financeiro: Financeiro }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [custo, setCusto] = useState(financeiro?.custo ? String(financeiro.custo) : "");
  const [r, setR] = useState({ natureza: "entrada_dinheiro", valor: "", taxa: "", previsto: "", obs: "" });
  const rec = financeiro?.recuperacao;
  return (
    <Bloco titulo="Financeiro (só gestão)">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium">Custo real do aparelho</span><Input value={custo} onChange={(e) => setCusto(e.target.value)} inputMode="decimal" className="w-40" /></label>
        <Button type="button" variant="outline" disabled={pendente} onClick={() => executar(() => salvarCustoRealAction(a.id, { custo: Number(custo.replace(",", ".")) }), "Custo salvo.")}>Salvar custo</Button>
      </div>
      {rec && (
        <div className={cn("rounded-lg p-3 text-sm", rec.classe === "ideal" ? "bg-success-soft" : rec.classe === "aceitavel" ? "bg-warning-soft" : "bg-danger-soft")}>
          <p className="font-semibold">Recuperação: {ROTULO_RECUPERACAO[rec.classe]} — {rec.percentual}% do custo</p>
          <p>Recebido (confirmado): {formatCurrency(rec.recebido)} · Falta: {formatCurrency(rec.falta)}</p>
          {rec.previsto > 0 && <p className="text-xs">Previsto ainda não recebido: {formatCurrency(rec.previsto)} (se entrar, falta {formatCurrency(rec.faltaSePrevistoEntrar)})</p>}
          <p className="mt-1 text-[11px] opacity-80">Indicador interno: não muda a entrada nem a parcela oferecidas ao cliente.</p>
        </div>
      )}
      {financeiro && financeiro.recebimentos.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {financeiro.recebimentos.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="flex-1">{NATUREZA[x.natureza] ?? x.natureza}</span>
              <span className="tabular-nums">{formatCurrency(x.valor_bruto)}{x.taxa > 0 && <span className="text-xs text-muted-foreground"> − taxa {formatCurrency(x.taxa)} = {formatCurrency(x.valor_bruto - x.taxa)}</span>}</span>
              {x.confirmado ? <span className="text-xs font-medium text-success-text">Recebido</span> : (
                <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={() => executar(() => confirmarRecebimentoAction(x.id), "Recebimento confirmado.")}>Confirmar recebimento</Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-2 rounded-lg border border-dashed border-border p-2 md:grid-cols-5">
        <select value={r.natureza} onChange={(e) => setR({ ...r, natureza: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-sm md:col-span-2" aria-label="Natureza">
          {Object.entries(NATUREZA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <Input value={r.valor} onChange={(e) => setR({ ...r, valor: e.target.value })} placeholder="Valor bruto" inputMode="decimal" aria-label="Valor bruto" />
        <Input value={r.taxa} onChange={(e) => setR({ ...r, taxa: e.target.value })} placeholder="Taxa/desconto" inputMode="decimal" aria-label="Taxa" />
        <Input type="date" value={r.previsto} onChange={(e) => setR({ ...r, previsto: e.target.value })} aria-label="Previsto para" />
        <Button type="button" size="sm" className="md:col-span-5 md:w-fit" disabled={pendente || !r.valor} onClick={() => executar(() => adicionarRecebimentoAction(a.id, { natureza: r.natureza, valorBruto: Number(r.valor.replace(",", ".")), taxa: r.taxa ? Number(r.taxa.replace(",", ".")) : 0, previstoPara: r.previsto, observacao: r.obs }), "Lançado como previsto. Confirme quando o dinheiro entrar.")}>Lançar valor previsto</Button>
      </div>
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}

const ETAPAS_MANUAIS: StatusAtendimento[] = ["aguardando_escolha_modalidade", "aguardando_pagamento", "aguardando_assinatura", "aguardando_compra_aparelho", "aguardando_retirada", "aguardando_entrega_usado"];

function PassoEtapa({ a }: { a: AtendimentoTela }) {
  const { erro, ok, pendente, executar } = useAcao();
  const [para, setPara] = useState("");
  const [obs, setObs] = useState("");
  const [motivo, setMotivo] = useState("");
  return (
    <Bloco titulo="Etapa e cancelamento">
      <div className="flex flex-wrap items-center gap-2">
        <select value={para} onChange={(e) => setPara(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" aria-label="Mover para a etapa">
          <option value="">Mover para…</option>
          {ETAPAS_MANUAIS.filter((s) => s !== a.status).map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
        </select>
        <Input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Observação (opcional)" className="w-56" aria-label="Observação" />
        <Button type="button" size="sm" variant="outline" disabled={pendente || !para} onClick={() => executar(() => mudarEtapaAction(a.id, para, obs), "Etapa atualizada.")}>Mover</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo do cancelamento" className="w-64" aria-label="Motivo do cancelamento" />
        <Button type="button" size="sm" variant="destructive" disabled={pendente || !motivo.trim()} onClick={() => executar(() => cancelarAtendimentoAction(a.id, motivo), "Atendimento cancelado.")}>Cancelar atendimento</Button>
      </div>
      <Mensagens erro={erro} ok={ok} />
    </Bloco>
  );
}
