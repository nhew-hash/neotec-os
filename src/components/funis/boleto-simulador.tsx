"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronDown, Loader2, MapPin, MessageCircle, ShieldCheck, Smartphone, Store, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { linkWhatsappComercial } from "@/config/whatsapp-comercial";
import { CAUCAO_MINIMO_PLANO, condicaoPlano, formatarReais, menorParcela, modeloPlano, modelosDestaque } from "@/config/boleto";
import { useTabelaPlano } from "@/components/loja/plano-mensal-context";
import { enviarLeadFunilAction } from "@/services/funis/funis.actions";
import {
  boletoAtendeRequisito, caucaoNaoAlcanca, formatarTelefoneBR, leadQualificado, mensagemWhatsapp, MENSAGEM_RAPIDA, MENSAGEM_SEM_REQUISITO_BOLETO,
  MENSAL_BOLETO, normalizarTelefoneBR, NOME_FUNIL, type RespostasFunil,
} from "@/services/funis/funis";
import {
  metaPixelCompleteRegistration, metaPixelContact, metaPixelCustom, metaPixelLeadComId, metaPixelViewContentPagina, obterAtribuicaoCompleta, obterFbcFbp,
} from "@/lib/meta-pixel";

/** Número real de aparelhos entregues — atualizar aqui quando crescer. */
export const APARELHOS_ENTREGUES = "Mais de 50";

const FUNIL = "iphone_boleto" as const;
const NOME = NOME_FUNIL[FUNIL];
const ETAPAS = ["Seu iPhone", "Caução", "Sobre você"] as const;

function sessaoUid(): string | null {
  try { return localStorage.getItem("neotec_sessao_uid"); } catch { return null; }
}

function fbqPadrao(evento: "InitiateCheckout" | "AddToCart", params: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { fbq?: (...a: unknown[]) => void };
  try { w.fbq?.("track", evento, params); } catch { /* pixel bloqueado não pode quebrar o funil */ }
}

function useUmaVez() {
  const feitos = useRef(new Set<string>());
  return (chave: string, fn: () => void) => {
    if (feitos.current.has(chave)) return;
    feitos.current.add(chave);
    fn();
  };
}

const opcaoClasse = (ativo: boolean) =>
  cn(
    "flex min-h-[54px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition-all active:scale-[0.99]",
    ativo ? "border-[#0B6FD8] bg-[#0B6FD8]/10 text-[#0E2A47] ring-2 ring-[#0B6FD8]/30" : "border-slate-200 bg-white text-slate-800 hover:border-[#0B6FD8]/50",
  );

function Radio({ ativo }: { ativo: boolean }) {
  return (
    <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", ativo ? "border-[#0B6FD8]" : "border-slate-300")}>
      {ativo && <span className="h-2.5 w-2.5 rounded-full bg-[#0B6FD8]" />}
    </span>
  );
}

export function BoletoSimulador({ fotos, modeloInicial }: { fotos: Record<string, string>; modeloInicial?: string | null }) {
  const umaVez = useUmaVez();
  // Tabela do plano mensal (Crediário): a mesma da IA do WhatsApp. Preço fixo por modelo, só seminovo.
  const tabela = useTabelaPlano();
  const destaques = modelosDestaque(tabela);
  const ehDestaque = (v: string) => destaques.some((d) => d.valor === v);
  const parcelaMin = menorParcela(tabela);
  const inicial = modeloPlano(tabela, modeloInicial)?.valor ?? "";
  const [destaque, setDestaque] = useState<string>(inicial || destaques[0]?.valor || "");
  const [etapa, setEtapa] = useState(0);
  const [modelo, setModelo] = useState(inicial);
  const [verTodos, setVerTodos] = useState((Boolean(inicial) && !ehDestaque(inicial)) || destaques.length === 0);
  const [mensal, setMensal] = useState("");
  const [entrada, setEntrada] = useState("");
  const [temUsado, setTemUsado] = useState<boolean | null>(null);
  const [modeloUsado, setModeloUsado] = useState("");
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [consentimento, setConsentimento] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [semCaucao, setSemCaucao] = useState<ReturnType<typeof caucaoNaoAlcanca>>(null);
  const [enviando, setEnviando] = useState(false);
  const [concluido, setConcluido] = useState<{ whatsappUrl: string } | null>(null);
  const eventId = useMemo(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : ""), []);
  const formRef = useRef<HTMLDivElement>(null);
  const linkRapido = linkWhatsappComercial(MENSAGEM_RAPIDA[FUNIL]);

  const escolhido = modeloPlano(tabela, modelo);
  const vitrine = modeloPlano(tabela, destaque);
  const progresso = concluido ? 100 : Math.round((etapa / ETAPAS.length) * 100);

  useEffect(() => {
    umaVez("view", () => metaPixelViewContentPagina(NOME));
    obterAtribuicaoCompleta();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function rolarFormulario() {
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function iniciou() {
    umaVez("inicio", () => {
      metaPixelCustom("InicioFormulario", { funil: FUNIL });
      fbqPadrao("InitiateCheckout", { content_name: NOME, content_category: "funil" });
    });
  }

  function cliqueWhatsapp(tipo: "rapido" | "agendar") {
    umaVez(`contact-${tipo}`, () => {
      metaPixelContact();
      metaPixelCustom("WhatsAppClique", { funil: FUNIL, tipo });
      if (tipo === "agendar") metaPixelCustom("AgendamentoSolicitado", { funil: FUNIL });
    });
  }

  function comecarCom(valor: string) {
    iniciou();
    setModelo(valor);
    if (!ehDestaque(valor)) setVerTodos(true);
    setEtapa(0);
    setConcluido(null);
    setBloqueado(false);
    setSemCaucao(null);
    rolarFormulario();
  }

  function continuar() {
    setErro(null);
    if (etapa === 0) {
      if (!modelo) return setErro("Escolha o modelo que você quer.");
      if (!mensal) return setErro("Escolha quanto cabe por mês.");
      umaVez("etapa1", () => fbqPadrao("AddToCart", { content_name: escolhido?.rotulo ?? "Outro modelo", content_ids: [modelo], content_type: "product" }));
    }
    if (etapa === 1) {
      if (!entrada) return setErro("Informe quanto você tem de caução.");
      if (temUsado === null) return setErro("Conte se você tem um iPhone usado.");
      if (temUsado && !modeloUsado.trim()) return setErro("Informe o modelo do seu iPhone.");
      const naoAlcanca = caucaoNaoAlcanca({ entrada, temUsado, modeloDesejado: modelo }, tabela);
      if (naoAlcanca) {
        metaPixelCustom("FunilCaucaoBaixo", { funil: FUNIL });
        return setSemCaucao(naoAlcanca);
      }
      if (!boletoAtendeRequisito({ entrada, temUsado, modeloUsado, modeloDesejado: modelo }, tabela)) {
        metaPixelCustom("FunilSemRequisito", { funil: FUNIL });
        return setBloqueado(true);
      }
      umaVez("etapa2", () => metaPixelCustom("EntradaInformada", { funil: FUNIL }));
    }
    setEtapa((e) => Math.min(e + 1, ETAPAS.length - 1));
    rolarFormulario();
  }

  function montarLead(): RespostasFunil {
    return {
      funil: FUNIL,
      respostas: {
        entrada, temUsado: temUsado === true, modeloUsado: temUsado ? modeloUsado.trim() : undefined, mensal, modeloDesejado: modelo,
        cidade: cidade.trim() || undefined,
      },
    };
  }

  async function enviar() {
    setErro(null);
    if (nome.trim().length < 2) return setErro("Informe seu nome.");
    const telefone = normalizarTelefoneBR(whatsapp);
    if (!telefone) return setErro("WhatsApp inválido. Use DDD + número, ex.: (34) 99999-9999.");
    if (!consentimento) return setErro("Para continuar, marque que concorda com o uso dos dados para o atendimento.");
    setEnviando(true);
    const lead = montarLead();
    const atribuicao = obterAtribuicaoCompleta();
    const { fbc, fbp } = obterFbcFbp(atribuicao.fbclid);
    const resultado = await enviarLeadFunilAction({
      funil: FUNIL, respostas: lead.respostas, nome: nome.trim(), whatsapp: telefone, consentimento: true, eventId,
      atribuicao: { ...atribuicao, fbc, fbp, sessaoUid: sessaoUid(), pagina: window.location.pathname },
    }).catch(() => null);
    setEnviando(false);
    if (resultado && !resultado.success && /caução|modelo do iPhone/.test(resultado.error)) return setErro(resultado.error);
    const whatsappUrl = resultado?.success ? resultado.data.whatsappUrl : linkWhatsappComercial(mensagemWhatsapp(lead, nome.trim(), tabela));
    if (resultado?.success) {
      umaVez("lead", () => {
        const qualificado = resultado.data.qualificado || leadQualificado(lead);
        metaPixelLeadComId({ contentName: NOME, qualificado }, eventId);
        metaPixelCompleteRegistration({ contentName: NOME }, eventId);
        metaPixelCustom("FormularioConcluido", { funil: FUNIL });
        if (qualificado) metaPixelCustom("LeadQualificado", { funil: FUNIL });
      });
    }
    setConcluido({ whatsappUrl });
    rolarFormulario();
  }

  const modelosVisiveis = verTodos ? tabela : destaques;

  return (
    <div className="min-h-screen bg-slate-50 pb-28 text-slate-900">
      {/* Topo */}
      <div className="bg-gradient-to-r from-[#8EDB2C] to-[#6cc21a] py-2 text-center text-xs font-bold tracking-wide text-[#0E2A47] sm:text-sm">
        iPhone no boleto · {escolhido ? `${escolhido.rotulo}: ${condicaoPlano(escolhido)}` : `caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}`}
      </div>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0E2A47]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/loja" aria-label="Neotec: ir para a página inicial">
            <Image src="/logo-neotec.png" alt="Neotec" width={120} height={30} className="h-7 w-auto brightness-0 invert" priority />
          </Link>
          <button type="button" onClick={() => comecarCom(modelo || destaque)} className="rounded-full bg-[#8EDB2C] px-4 py-2 text-xs font-bold text-[#0E2A47] shadow-sm transition hover:brightness-105">
            Simular parcela
          </button>
        </div>
      </header>

      {/* Hero + calculadora */}
      <section className="relative overflow-hidden bg-[#0E2A47] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0B6FD8]/40 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-[#8EDB2C]/20 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-5xl gap-8 px-5 pb-14 pt-8 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <p className="funil-entrada mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
              <Store className="h-3.5 w-3.5 text-[#8EDB2C]" aria-hidden />Neotec · Araguari - MG
            </p>
            <h1 className="funil-entrada font-display text-[2rem] font-bold leading-[1.08] tracking-tight sm:text-5xl">
              Seu próximo iPhone está mais perto do que você imagina!
            </h1>
            <p className="funil-entrada mt-4 max-w-xl text-base text-white/75 sm:text-lg">
              Conquiste seu iPhone pagando por mês, com caução a partir de {formatarReais(CAUCAO_MINIMO_PLANO)}. Todos os aparelhos do plano são seminovos, testados e revisados pela nossa assistência. A análise é feita pelo WhatsApp, sem sair de casa, e na loja você vem só para fechar e pegar o aparelho.
            </p>
            <p className="funil-entrada mt-5 inline-flex items-center gap-2 text-sm text-white/80">
              <BadgeCheck className="h-5 w-5 text-[#8EDB2C]" aria-hidden /><strong className="text-white">{APARELHOS_ENTREGUES}</strong> aparelhos entregues
            </p>
          </div>

          {/* Quanto fica a parcela */}
          <div className="funil-entrada relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#0B1F36] to-[#0a1830] p-5 shadow-2xl sm:p-6">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[18px] border-[#8EDB2C]/25" aria-hidden />
            <div className="relative flex gap-4">
              <div className="flex-1">
                <h2 className="font-display text-2xl font-bold leading-tight">Quanto fica a parcela do seu iPhone?</h2>
                {vitrine ? (
                  <>
                    <p className="mt-3 text-sm text-white/70">{vitrine.rotulo}<br />{vitrine.parcelas}x de</p>
                    <p className="font-display text-5xl font-bold tracking-tight">{formatarReais(vitrine.parcela)}<span className="text-lg font-medium text-white/70">/mês</span></p>
                    <p className="mt-1 text-xs text-white/60">+ caução de {formatarReais(vitrine.caucao)}</p>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-white/70">Caução a partir de {formatarReais(CAUCAO_MINIMO_PLANO)}. A gente confirma o valor do seu modelo pelo WhatsApp.</p>
                )}
              </div>
              {vitrine && fotos[vitrine.valor] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotos[vitrine.valor]} alt={vitrine.rotulo} className="h-32 w-28 shrink-0 self-center rounded-2xl bg-white object-contain p-2 sm:h-40 sm:w-32" />
              )}
            </div>
            <div className="relative mt-5 grid grid-cols-3 gap-2">
              {destaques.map((x) => (
                <button key={x.valor} type="button" onClick={() => setDestaque(x.valor)} aria-pressed={destaque === x.valor}
                  className={cn("rounded-2xl px-2 py-3 text-xs font-bold transition sm:text-sm", destaque === x.valor ? "bg-white text-[#0E2A47]" : "bg-white/10 text-white hover:bg-white/15")}>
                  {x.rotulo.replace("iPhone ", "")}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => comecarCom(destaque)}
              className="relative mt-4 flex h-14 w-full items-center justify-between rounded-full bg-gradient-to-r from-[#8EDB2C] to-[#6cc21a] pl-6 pr-2 text-base font-bold text-[#0E2A47] shadow-[0_12px_30px_-10px_rgba(142,219,44,0.8)] transition hover:brightness-105">
              QUERO MEU IPHONE
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E2A47] text-[#8EDB2C]"><ArrowRight className="h-5 w-5" aria-hidden /></span>
            </button>
            <a href={linkRapido} target="_blank" rel="noopener noreferrer" onClick={() => cliqueWhatsapp("rapido")} className="relative mt-3 flex items-center justify-center gap-2 text-sm font-medium text-white/80 hover:text-white">
              <MessageCircle className="h-4 w-4 text-[#8EDB2C]" aria-hidden />Prefere atendimento rápido? Chame no WhatsApp.
            </a>
          </div>
        </div>
      </section>

      {/* Faixa de benefícios */}
      <div className="overflow-hidden border-y border-slate-200 bg-white py-3">
        <div className="funil-marquee flex w-max gap-8 whitespace-nowrap text-sm font-semibold text-[#0E2A47]">
          {[0, 1].map((k) => (
            <div key={k} className="flex gap-8" aria-hidden={k === 1}>
              {["Pagamento mensal no boleto", `Caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}`, "Só seminovos testados e revisados", "Seu iPhone usado pode entrar no caução", "Sem usar o limite do cartão", "Garantia Neotec", "Loja física em Araguari"].map((t) => (
                <span key={t} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#8EDB2C]" />{t}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Simulador */}
      <section className="mx-auto mt-8 max-w-xl px-4" ref={formRef} style={{ scrollMarginTop: 72 }}>
        {/* Resumo do aparelho */}
        <div className="flex items-center gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
            {escolhido && fotos[escolhido.valor] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotos[escolhido.valor]} alt="" className="h-14 w-14 object-contain" />
            ) : <Smartphone className="h-7 w-7 text-slate-400" aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500">Simulando parcela de</p>
            <p className="truncate font-display text-lg font-bold text-[#0E2A47]">{escolhido?.rotulo ?? (modelo === "outro" ? "Outro modelo" : "Escolha seu iPhone")}</p>
            {escolhido && <p className="text-sm font-semibold text-[#3f8a0a]">{condicaoPlano(escolhido)}/mês</p>}
          </div>
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e2e8f0" strokeWidth="3" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#8EDB2C" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(progresso / 100) * 97.4} 97.4`} className="transition-all duration-500" />
            </svg>
            <span className="text-xs font-bold text-[#0E2A47]">{progresso}%</span>
          </div>
        </div>

        {/* Etapas */}
        {!concluido && (
          <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Etapas">
            {ETAPAS.map((rotulo, i) => (
              <li key={rotulo} className="flex flex-col gap-1.5">
                <span className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <span className={cn("block h-full rounded-full bg-gradient-to-r from-[#0B6FD8] to-[#8EDB2C] transition-all duration-500", i < etapa ? "w-full" : i === etapa ? "w-1/3" : "w-0")} />
                </span>
                <span className={cn("text-xs font-semibold", i <= etapa ? "text-[#0E2A47]" : "text-slate-400")}>{i + 1}. {rotulo}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_20px_50px_-25px_rgba(14,42,71,0.35)] sm:p-7">
          {concluido ? (
            <div className="funil-entrada flex flex-col items-center gap-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#8EDB2C]/20"><Check className="h-7 w-7 text-[#3f7a0a]" aria-hidden /></span>
              {escolhido && (
                <div className="w-full rounded-2xl bg-[#0E2A47] p-4 text-white">
                  <p className="text-sm text-white/70">{escolhido.rotulo} no boleto · {escolhido.parcelas}x de</p>
                  <p className="font-display text-4xl font-bold">{formatarReais(escolhido.parcela)}<span className="text-base font-medium text-white/70">/mês</span></p>
                  <p className="mt-1 text-xs text-white/60">+ caução de {formatarReais(escolhido.caucao)} (seu iPhone usado pode entrar no caução)</p>
                </div>
              )}
              <p className="text-base text-slate-700">
                Perfeito! Recebemos suas informações. Chame a gente no WhatsApp: fazemos a sua análise por lá e o resultado sai no mesmo dia.
              </p>
              <a href={concluido.whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => cliqueWhatsapp("agendar")}
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3 text-center text-base font-bold text-white shadow-[0_12px_30px_-12px_rgba(37,211,102,0.9)] transition hover:brightness-105">
                <MessageCircle className="h-5 w-5 shrink-0" aria-hidden />FAZER MINHA ANÁLISE PELO WHATSAPP
              </a>
              <p className="text-xs text-slate-500">Valores de referência. A condição final sai na análise pelo WhatsApp, com a sua autorização — enviar o formulário não significa aprovação.</p>
            </div>
          ) : semCaucao ? (
            <div className="funil-entrada flex flex-col gap-4">
              <p className="text-base text-slate-700">{semCaucao.mensagem}</p>
              {semCaucao.cabem.length > 0 && (
                <div className="flex flex-col gap-2">
                  {semCaucao.cabem.map((x) => (
                    <button key={x.valor} type="button" onClick={() => { setModelo(x.valor); setSemCaucao(null); setErro(null); setEtapa(2); rolarFormulario(); }} className={opcaoClasse(false)}>
                      <span className="flex-1">{x.rotulo}</span>
                      <span className="text-xs font-semibold text-slate-500">{condicaoPlano(x)}</span>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => { setSemCaucao(null); setTemUsado(true); setErro(null); }} className="text-sm font-semibold text-[#0B6FD8] hover:underline">
                Tenho um iPhone usado pra entrar no caução
              </button>
              <button type="button" onClick={() => { setSemCaucao(null); setErro(null); }} className="mx-auto flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
                <ArrowLeft className="h-4 w-4" aria-hidden />Revisar minhas respostas
              </button>
            </div>
          ) : bloqueado ? (
            <div className="funil-entrada flex flex-col gap-4 text-center">
              <p className="text-base text-slate-700">{MENSAGEM_SEM_REQUISITO_BOLETO}</p>
              <a href={linkRapido} target="_blank" rel="noopener noreferrer" onClick={() => cliqueWhatsapp("rapido")} className="mx-auto flex items-center gap-2 text-sm font-semibold text-[#0B6FD8] hover:underline">
                <MessageCircle className="h-4 w-4" aria-hidden />Falar com a Neotec
              </a>
              <button type="button" onClick={() => { setBloqueado(false); setErro(null); }} className="mx-auto flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
                <ArrowLeft className="h-4 w-4" aria-hidden />Revisar minhas respostas
              </button>
            </div>
          ) : (
            <div key={etapa} className="funil-entrada flex flex-col gap-5">
              {etapa === 0 && (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0E2A47]">Seu iPhone</h2>
                    <p className="text-sm text-slate-500">Três toques rápidos. Sem pegadinha.</p>
                  </div>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-2 text-[15px] font-semibold text-[#0E2A47]">Qual modelo deseja adquirir?</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {modelosVisiveis.map((x) => (
                        <button key={x.valor} type="button" aria-pressed={modelo === x.valor} onClick={() => { iniciou(); setModelo(x.valor); setErro(null); }} className={opcaoClasse(modelo === x.valor)}>
                          <Radio ativo={modelo === x.valor} />
                          <span className="flex-1">{x.rotulo}</span>
                          <span className="text-xs font-semibold text-slate-500">{x.parcelas}x {formatarReais(x.parcela)}</span>
                        </button>
                      ))}
                      {verTodos && (
                        <button type="button" aria-pressed={modelo === "outro"} onClick={() => { iniciou(); setModelo("outro"); setErro(null); }} className={opcaoClasse(modelo === "outro")}>
                          <Radio ativo={modelo === "outro"} /><span className="flex-1">Outro modelo</span>
                        </button>
                      )}
                    </div>
                    {!verTodos && (
                      <button type="button" onClick={() => setVerTodos(true)} className="mx-auto mt-1 flex items-center gap-1 text-sm font-semibold text-[#0B6FD8]">
                        Ver todos os modelos<ChevronDown className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </fieldset>
                  <fieldset>
                    <legend className="mb-2 text-[15px] font-semibold text-[#0E2A47]">Quanto você consegue pagar mensalmente?</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {MENSAL_BOLETO.map((o) => (
                        <button key={o.valor} type="button" aria-pressed={mensal === o.valor} onClick={() => { iniciou(); setMensal(o.valor); setErro(null); }} className={cn(opcaoClasse(mensal === o.valor), "text-sm")}>
                          <Radio ativo={mensal === o.valor} />{o.rotulo}
                        </button>
                      ))}
                    </div>
                    {parcelaMin && <p className="mt-2 text-xs text-slate-500">Parcelas a partir de {formatarReais(parcelaMin)}/mês, conforme o modelo.</p>}
                  </fieldset>
                </>
              )}

              {etapa === 1 && (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0E2A47]">Caução</h2>
                    <p className="text-sm text-slate-500">
                      {escolhido
                        ? `O caução do ${escolhido.rotulo} é ${formatarReais(escolhido.caucao)}. Seu iPhone usado pode entrar no caução.`
                        : `Caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}. Seu iPhone usado pode entrar no caução.`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="caucao" className="text-[15px] font-semibold text-[#0E2A47]">Quanto você tem pra dar de caução?</label>
                    <div className="flex h-14 items-center rounded-2xl border border-slate-300 px-4 focus-within:border-[#0B6FD8] focus-within:ring-2 focus-within:ring-[#0B6FD8]/25">
                      <span className="mr-2 text-base font-semibold text-slate-500">R$</span>
                      <input id="caucao" inputMode="numeric" value={entrada ? Number(entrada).toLocaleString("pt-BR") : ""} placeholder="Ex.: 1.600"
                        onChange={(e) => { setEntrada(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 6)); setErro(null); }}
                        className="h-full flex-1 bg-transparent text-lg outline-none" />
                    </div>
                  </div>
                  <fieldset>
                    <legend className="mb-2 text-[15px] font-semibold text-[#0E2A47]">Você tem um iPhone usado pra entrar no caução?</legend>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" aria-pressed={temUsado === true} onClick={() => { setTemUsado(true); setErro(null); }} className={opcaoClasse(temUsado === true)}><Radio ativo={temUsado === true} />Sim</button>
                      <button type="button" aria-pressed={temUsado === false} onClick={() => { setTemUsado(false); setErro(null); }} className={opcaoClasse(temUsado === false)}><Radio ativo={temUsado === false} />Não</button>
                    </div>
                    {temUsado && (
                      <div className="funil-entrada mt-3 flex flex-col gap-2">
                        <label htmlFor="modeloUsado" className="text-[15px] font-semibold text-[#0E2A47]">Qual é o modelo do seu iPhone?</label>
                        <input id="modeloUsado" autoFocus value={modeloUsado} onChange={(e) => setModeloUsado(e.target.value)} maxLength={120} placeholder="Ex.: iPhone 12 Pro Max 128 GB"
                          className="h-14 rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" />
                      </div>
                    )}
                  </fieldset>
                </>
              )}

              {etapa === 2 && (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0E2A47]">Sobre você</h2>
                    <p className="text-sm text-slate-500">Para o consultor saber com quem está falando.</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="nome" className="text-[15px] font-semibold text-[#0E2A47]">Qual é o seu nome?</label>
                    <input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="name" placeholder="Seu nome"
                      className="h-14 rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="whatsapp" className="text-[15px] font-semibold text-[#0E2A47]">Qual é seu WhatsApp?</label>
                    <input id="whatsapp" inputMode="tel" autoComplete="tel" value={formatarTelefoneBR(whatsapp)} placeholder="(34) 99999-9999"
                      onChange={(e) => { let d = e.target.value.replace(/\D/g, ""); if (d.length > 11 && d.startsWith("55")) d = d.slice(2); setWhatsapp(d.slice(0, 11)); }}
                      className="h-14 rounded-2xl border border-slate-300 px-4 text-lg tracking-wide outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" />
                    <p className="text-xs text-slate-500">É por aqui que a Neotec fala com você.</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="cidade" className="text-[15px] font-semibold text-[#0E2A47]">Em qual cidade você mora? <span className="font-normal text-slate-400">(opcional)</span></label>
                    <input id="cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} maxLength={80} autoComplete="address-level2" placeholder="Ex.: Araguari"
                      className="h-14 rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" />
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0B6FD8]" />
                    <span>
                      Concordo que a Neotec use meu nome, WhatsApp e estas respostas somente para entrar em contato sobre este atendimento (LGPD). Não pedimos CPF nem documentos aqui; a análise é feita pelo WhatsApp, com a sua autorização, o aparelho usado é avaliado na loja, e enviar este formulário não significa aprovação.
                    </span>
                  </label>
                </>
              )}

              {erro && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{erro}</p>}

              <div className="flex items-center gap-3">
                {etapa > 0 && (
                  <button type="button" onClick={() => { setErro(null); setEtapa((e) => e - 1); }} className="flex h-12 items-center gap-1 rounded-xl px-2 text-sm font-medium text-slate-500 hover:text-slate-800">
                    <ArrowLeft className="h-4 w-4" aria-hidden />Voltar
                  </button>
                )}
                {etapa < 2 ? (
                  <button type="button" onClick={continuar} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0B6FD8] px-6 text-base font-bold text-white transition hover:brightness-110">
                    Continuar<ArrowRight className="h-5 w-5" aria-hidden />
                  </button>
                ) : (
                  <button type="button" disabled={enviando} onClick={() => void enviar()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0B6FD8] px-6 text-base font-bold text-white transition hover:brightness-110 disabled:opacity-60">
                    {enviando && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}{enviando ? "Enviando..." : "VER MINHA CONDIÇÃO"}
                  </button>
                )}
              </div>
              <p className="-mt-2 text-center text-xs text-slate-500">Simulação gratuita. Você não está comprando nada agora.</p>
            </div>
          )}
        </div>

        <p className="mt-4 flex items-start justify-center gap-2 text-center text-sm text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0B6FD8]" aria-hidden />A análise de crédito é feita pelo WhatsApp, com a sua autorização. O iPhone usado é avaliado na loja.
        </p>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Seus dados são usados só para este atendimento.</p>
      </section>

      {/* Como funciona */}
      <section className="mx-auto mt-14 max-w-5xl px-5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0B6FD8]">Como funciona</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0E2A47]">Do simulador ao iPhone na sua mão</h2>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Simule aqui", "Escolha o modelo e veja a parcela a partir de quanto fica."],
            ["Análise pelo WhatsApp", "Suas respostas já vão na mensagem. Com a sua autorização, o resultado sai no mesmo dia."],
            ["Fecha na loja", `Você vem só pra fechar e pegar o aparelho. Seu usado é avaliado aqui. Caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}.`],
            ["Pagamento mensal", "Fechou o plano, você paga mês a mês no boleto, sem usar o cartão."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-3xl border border-slate-200 bg-white p-5">
              <span className="font-display text-4xl font-bold text-[#8EDB2C]">{i + 1}</span>
              <p className="mt-2 font-display text-lg font-bold text-[#0E2A47]">{t}</p>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Dúvidas */}
      <section className="mx-auto mt-14 max-w-3xl px-5">
        <h2 className="font-display text-3xl font-bold tracking-tight text-[#0E2A47]">Ficou alguma dúvida?</h2>
        <div className="mt-5 divide-y divide-slate-200 rounded-3xl border border-slate-200 bg-white">
          {[
            ["Preciso ter cartão de crédito?", "Não. O pagamento é mensal, no boleto, sem usar o limite do cartão."],
            ["Qual é o caução?", `A partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}. Cada modelo tem o seu caução, que aparece quando você escolhe o iPhone. Seu iPhone usado também pode entrar no caução, depois de avaliado na loja.`],
            ["Tem iPhone lacrado nesse plano?", "Não. No plano mensal todos os aparelhos são seminovos, testados e revisados pela nossa assistência, com qualidade Neotec. Lacrado sai à vista ou no cartão."],
            ["Como é a análise?", "Pelo WhatsApp, com a sua autorização, e o resultado sai no mesmo dia. Aqui no site a gente não pede CPF nem documentos."],
            ["Os aparelhos têm garantia?", "Sim. Todo aparelho sai com garantia Neotec, revisado pela nossa assistência técnica."],
            ["Precisa de consulta ao SPC?", "Na locação, não. Onde fica a loja: Araguari - MG. Você vem só para fechar e pegar o aparelho."],
          ].map(([q, a]) => (
            <details key={q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-[#0E2A47]">
                {q}<ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-2 text-sm text-slate-600">{a}</p>
            </details>
          ))}
        </div>
        <button type="button" onClick={() => comecarCom(modelo || destaque)} className="mx-auto mt-6 flex h-14 items-center justify-center gap-2 rounded-full bg-[#0B6FD8] px-8 text-base font-bold text-white">
          <Wallet className="h-5 w-5" aria-hidden />Simular minha parcela
        </button>
      </section>

      {/* WhatsApp sempre visível */}
      <a href={concluido?.whatsappUrl ?? linkRapido} target="_blank" rel="noopener noreferrer" onClick={() => cliqueWhatsapp(concluido ? "agendar" : "rapido")}
        className="fixed bottom-4 left-4 right-4 z-40 flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-bold text-white shadow-[0_14px_34px_-10px_rgba(37,211,102,0.85)] sm:left-auto sm:w-auto sm:px-6">
        <MessageCircle className="h-5 w-5" aria-hidden />{concluido ? "Fazer minha análise" : "Falar no WhatsApp"}
      </a>
    </div>
  );
}
