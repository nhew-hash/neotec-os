"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils";
import { buscarClientePorCpfAction, escolherPropostaAction, iniciarAtendimentoAction, salvarOrcamentoAction } from "@/services/crediario-inteligente/ci.actions";
import { comporEntrada, cpfValido, ROTULO_COMPOSICAO, type AparelhoCatalogo, type CondicaoComercial } from "@/services/crediario-inteligente/regras";
import { EscadaUpgrade } from "./escada-upgrade";

type Etapa = 1 | 2 | 3;
export type RetomadaSimulacao = {
  id: string;
  clienteNome: string;
  entradaDinheiro: number;
  temUsado: boolean;
  usado: Record<string, string | number | null> | null;
  usadoValor: number;
  capacidadeMensal: number | null;
};

const numero = (v: string) => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/**
 * Nova simulação em 3 passos: cliente → poder de compra → escada de upgrade.
 * O vendedor não faz conta: a entrada total, a regra da 1ª parcela e o que
 * cabe no orçamento saem prontos.
 */
export function NovaSimulacao({ aparelhos, condicoes, retomada }: { aparelhos: AparelhoCatalogo[]; condicoes: CondicaoComercial[]; retomada: RetomadaSimulacao | null }) {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>(retomada ? (retomada.capacidadeMensal ? 3 : 2) : 1);
  const [atendimentoId, setAtendimentoId] = useState<string | null>(retomada?.id ?? null);
  const [nomeCliente, setNomeCliente] = useState(retomada?.clienteNome ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  // Passo 1
  const [cad, setCad] = useState({ cpf: "", nome: "", whatsapp: "", cep: "", numero: "", carteira: "" as "" | "sim" | "nao", profissao: "", renda: "", observacoes: "" });
  const [abertoId, setAbertoId] = useState<string | null>(null);
  // Passo 2
  const [orc, setOrc] = useState({
    dinheiro: retomada ? String(retomada.entradaDinheiro || "") : "",
    temUsado: retomada?.temUsado ?? false,
    usadoValor: retomada?.usadoValor ? String(retomada.usadoValor) : "",
    mensal: retomada?.capacidadeMensal ? String(retomada.capacidadeMensal) : "",
    usado: { marca: "Apple", modelo: "", armazenamento: "", cor: "", bateria: "", tela: "", carcaca: "", faceId: "", cameras: "", imei: "", observacoes: "", ...(retomada?.usado as Record<string, string> | null ?? {}) },
  });
  const entrada = comporEntrada({ dinheiro: numero(orc.dinheiro), usado: orc.temUsado ? numero(orc.usadoValor) : 0 });

  function consultarCpf() {
    if (!cpfValido(cad.cpf)) return;
    start(async () => {
      const r = await buscarClientePorCpfAction(cad.cpf);
      if (!r.success) return setErro(r.error);
      setErro(null);
      if (!r.data) { setAviso("CPF sem cadastro: preencha os dados para cadastrar."); setAbertoId(null); return; }
      setAviso(`Cliente já cadastrado: ${r.data.nome}. Confira e complete os dados.`);
      setAbertoId(r.data.atendimentoAbertoId);
      setCad((c) => ({ ...c, nome: r.data!.nome, whatsapp: r.data!.whatsapp ?? c.whatsapp, cep: r.data!.cep ?? c.cep, numero: r.data!.numero ?? c.numero, profissao: r.data!.profissao ?? c.profissao, renda: r.data!.renda != null ? String(r.data!.renda) : c.renda }));
    });
  }

  function enviarCadastro(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!cad.carteira) return setErro("Informe se trabalha com carteira assinada.");
    start(async () => {
      const r = await iniciarAtendimentoAction({
        nome: cad.nome, cpf: cad.cpf, whatsapp: cad.whatsapp, cep: cad.cep, numero: cad.numero, carteiraAssinada: cad.carteira === "sim",
        profissao: cad.profissao || undefined, renda: cad.renda ? numero(cad.renda) : null, observacoes: cad.observacoes || undefined,
      });
      if (!r.success) return setErro(r.error);
      if (r.data.existente) { router.push(`/crediario/atendimentos/${r.data.id}`); return; }
      setAtendimentoId(r.data.id);
      setNomeCliente(cad.nome);
      setAviso(null);
      setEtapa(2);
    });
  }

  function enviarOrcamento(e: React.FormEvent) {
    e.preventDefault();
    if (!atendimentoId) return;
    setErro(null);
    start(async () => {
      const u = orc.usado;
      const r = await salvarOrcamentoAction(atendimentoId, {
        entradaDinheiro: numero(orc.dinheiro), temUsado: orc.temUsado, usadoValor: orc.temUsado ? numero(orc.usadoValor) : 0, capacidadeMensal: numero(orc.mensal),
        usado: orc.temUsado ? { ...u, bateria: u.bateria === "" ? null : Number(u.bateria) } : null,
      });
      if (!r.success) return setErro(r.error);
      setEtapa(3);
    });
  }

  function escolher(aparelhoId: string, modalidade: "neoloc" | "parcelex") {
    if (!atendimentoId) return;
    setErro(null);
    start(async () => {
      const r = await escolherPropostaAction(atendimentoId, { aparelhoId, modalidade });
      if (!r.success) return setErro(r.error);
      router.push(`/crediario/atendimentos/${atendimentoId}`);
    });
  }

  const passos = ["Cliente", "Poder de compra", "Aparelhos"];

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex gap-2" aria-label="Passos">
        {passos.map((p, i) => (
          <li key={p} className={cn("flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border px-2 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm", etapa === i + 1 ? "border-primary bg-primary/5 font-semibold" : etapa > i + 1 ? "border-success/40 text-success-text" : "border-border text-muted-foreground")}>
            <span className="tabular-nums">{i + 1}.</span><span className="truncate">{p}</span>
          </li>
        ))}
      </ol>
      {nomeCliente && etapa > 1 && <p className="text-sm text-muted-foreground">Cliente: <strong className="text-foreground">{nomeCliente}</strong></p>}
      {aviso && <p role="status" className="rounded-md bg-secondary px-3 py-2 text-sm">{aviso}</p>}
      {erro && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{erro}</p>}

      {etapa === 1 && (
        <form onSubmit={enviarCadastro} className="grid gap-4 rounded-2xl border border-border bg-card p-4 md:grid-cols-2">
          <Campo rotulo="CPF *"><Input value={cad.cpf} onChange={(e) => setCad({ ...cad, cpf: e.target.value })} onBlur={consultarCpf} inputMode="numeric" placeholder="000.000.000-00" required />
            {cad.cpf && !cpfValido(cad.cpf) && <span className="text-xs text-danger">CPF inválido</span>}</Campo>
          {abertoId && <p className="text-sm md:col-span-2">Este cliente já tem um atendimento aberto. <Link href={`/crediario/atendimentos/${abertoId}`} className="font-medium text-primary hover:underline">Continuar esse atendimento →</Link></p>}
          <Campo rotulo="Nome completo *"><Input value={cad.nome} onChange={(e) => setCad({ ...cad, nome: e.target.value })} required minLength={5} autoComplete="off" /></Campo>
          <Campo rotulo="Telefone/WhatsApp *"><Input value={cad.whatsapp} onChange={(e) => setCad({ ...cad, whatsapp: e.target.value })} inputMode="tel" placeholder="(34) 99999-0000" required /></Campo>
          <Campo rotulo="CEP *"><Input value={cad.cep} onChange={(e) => setCad({ ...cad, cep: e.target.value })} inputMode="numeric" placeholder="00000-000" required /></Campo>
          <Campo rotulo="Número da residência *"><Input value={cad.numero} onChange={(e) => setCad({ ...cad, numero: e.target.value })} required /></Campo>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-sm font-medium">Trabalha com carteira assinada? *</legend>
            <div className="flex gap-2">
              {(["sim", "nao"] as const).map((v) => (
                <Button key={v} type="button" variant={cad.carteira === v ? "default" : "outline"} onClick={() => setCad({ ...cad, carteira: v })} aria-pressed={cad.carteira === v}>{v === "sim" ? "Sim" : "Não"}</Button>
              ))}
            </div>
          </fieldset>
          <Campo rotulo="Profissão"><Input value={cad.profissao} onChange={(e) => setCad({ ...cad, profissao: e.target.value })} /></Campo>
          <Campo rotulo="Renda mensal (se a análise pedir)"><Input value={cad.renda} onChange={(e) => setCad({ ...cad, renda: e.target.value })} inputMode="decimal" placeholder="R$" /></Campo>
          <Campo rotulo="Observações do vendedor" className="md:col-span-2"><Textarea value={cad.observacoes} onChange={(e) => setCad({ ...cad, observacoes: e.target.value })} rows={2} /></Campo>
          <div className="md:col-span-2"><Button type="submit" size="lg" disabled={pendente}>{pendente && <Loader2 className="h-4 w-4 animate-spin" />}Continuar</Button></div>
        </form>
      )}

      {etapa === 2 && (
        <form onSubmit={enviarOrcamento} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Campo rotulo="Quanto tem para entrada em dinheiro/Pix?"><Input value={orc.dinheiro} onChange={(e) => setOrc({ ...orc, dinheiro: e.target.value })} inputMode="decimal" placeholder="R$ 0" /></Campo>
            <Campo rotulo="Quanto consegue pagar por mês? *"><Input value={orc.mensal} onChange={(e) => setOrc({ ...orc, mensal: e.target.value })} inputMode="decimal" placeholder="R$" required /></Campo>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-sm font-medium">Tem aparelho usado para dar na troca?</legend>
            <div className="flex gap-2">
              <Button type="button" variant={orc.temUsado ? "default" : "outline"} onClick={() => setOrc({ ...orc, temUsado: true })} aria-pressed={orc.temUsado}>Sim</Button>
              <Button type="button" variant={!orc.temUsado ? "default" : "outline"} onClick={() => setOrc({ ...orc, temUsado: false })} aria-pressed={!orc.temUsado}>Não</Button>
            </div>
          </fieldset>
          {orc.temUsado && (
            <div className="grid gap-3 rounded-xl border border-border p-3 md:grid-cols-3">
              {([
                ["marca", "Marca"], ["modelo", "Modelo *"], ["armazenamento", "Armazenamento"], ["cor", "Cor"], ["bateria", "Saúde da bateria (%)"],
                ["tela", "Estado da tela"], ["carcaca", "Estado da carcaça"], ["faceId", "Face ID / biometria"], ["cameras", "Câmeras"], ["imei", "IMEI"],
              ] as const).map(([k, r]) => (
                <Campo key={k} rotulo={r}><Input value={String(orc.usado[k] ?? "")} onChange={(e) => setOrc({ ...orc, usado: { ...orc.usado, [k]: e.target.value } })} inputMode={k === "bateria" || k === "imei" ? "numeric" : undefined} /></Campo>
              ))}
              <Campo rotulo="Observações" className="md:col-span-2"><Input value={String(orc.usado.observacoes ?? "")} onChange={(e) => setOrc({ ...orc, usado: { ...orc.usado, observacoes: e.target.value } })} /></Campo>
              <Campo rotulo="Valor aprovado na avaliação *"><Input value={orc.usadoValor} onChange={(e) => setOrc({ ...orc, usadoValor: e.target.value })} inputMode="decimal" placeholder="R$" /></Campo>
              <p className="text-xs text-muted-foreground md:col-span-3">O cliente continua com o usado até buscar o novo; a conferência (IMEI e estado) acontece na entrega. Fotos do usado: depois de salvar, na tela do atendimento.</p>
            </div>
          )}
          <div className="rounded-xl bg-secondary/60 p-3 text-sm">
            <p>Entrada total: <strong className="tabular-nums">{formatCurrency(entrada.total)}</strong> <span className="text-muted-foreground">({ROTULO_COMPOSICAO[entrada.composicao]})</span></p>
            {entrada.exigePrimeiraParcela && <p className="mt-1 font-medium text-warning-text">Entrada só com aparelho usado: na NeoLoc, a 1ª parcela precisa ser paga para seguir com a contratação e a retirada.</p>}
          </div>
          <div className="flex gap-2">
            {!retomada && <Button type="button" variant="ghost" onClick={() => setEtapa(1)} disabled={pendente}>Voltar</Button>}
            <Button type="submit" size="lg" disabled={pendente}>{pendente && <Loader2 className="h-4 w-4 animate-spin" />}Ver aparelhos</Button>
          </div>
        </form>
      )}

      {etapa === 3 && (
        <div className="flex flex-col gap-3">
          <Button type="button" variant="ghost" className="w-fit" onClick={() => setEtapa(2)} disabled={pendente}>← Mudar orçamento</Button>
          <EscadaUpgrade aparelhos={aparelhos} condicoes={condicoes} entradaTotal={entrada.total} capacidadeMensal={numero(orc.mensal)} onEscolher={escolher} escolhendo={pendente} />
        </div>
      )}
    </div>
  );
}

function Campo({ rotulo, children, className }: { rotulo: string; children: React.ReactNode; className?: string }) {
  // <label> envolvendo o campo: o rótulo fica ligado ao campo (leitor de tela, toque no rótulo).
  return <label className={cn("flex flex-col gap-1.5", className)}><span className="text-sm font-medium">{rotulo}</span>{children}</label>;
}
