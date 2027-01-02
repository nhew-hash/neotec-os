"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, Loader2, MapPin, MessageCircle, ShieldCheck, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { linkWhatsappComercial } from "@/config/whatsapp-comercial";
import { enviarLeadFunilAction } from "@/services/funis/funis.actions";
import { formatarTelefoneBR, leadQualificado, mensagemWhatsapp, MENSAGEM_RAPIDA, normalizarTelefoneBR, NOME_FUNIL, type FunilId, type Opcao, type RespostasFunil } from "@/services/funis/funis";
import { metaPixelCompleteRegistration, metaPixelContact, metaPixelCustom, metaPixelLeadComId, metaPixelViewContentPagina, obterAtribuicaoCompleta, obterFbcFbp, obterPrimeiraVisita } from "@/lib/meta-pixel";
import { rastrearEventoFunil } from "@/components/loja/loja-tracking-provider";
import { instituicaoPorUtm, VINCULOS_INSTITUICAO, type InstituicaoCampanha, type VinculoInstituicao } from "@/config/neotec-empresas";

export type Respostas = Record<string, string | boolean | string[] | undefined>;

export type Etapa =
  | { id: string; tipo: "opcoes"; pergunta: string; opcoes: Opcao[]; ajuda?: string }
  | { id: string; tipo: "multi"; pergunta: string; opcoes: Opcao[]; max: number; ajuda?: string }
  | { id: string; tipo: "simnao"; pergunta: string; seSim?: { id: string; pergunta: string; placeholder: string }; ajuda?: string }
  | { id: string; tipo: "texto"; pergunta: string; placeholder: string; ajuda?: string }
  | { id: "nome"; tipo: "nome"; pergunta: string }
  | { id: "whatsapp"; tipo: "whatsapp"; pergunta: string };

export interface ConfigFunil {
  funil: FunilId;
  titulo: string;
  subtitulo: string;
  cta: string;
  destaques: string[];
  etapas: Etapa[];
  /** Respostas do formulário → formato do lead. */
  montarLead: (r: Respostas) => RespostasFunil;
  /** Depois de cada etapa: devolve uma mensagem pra PARAR o formulário (sem mandar ao vendedor). */
  bloqueio?: (r: Respostas, etapaId: string) => string | null;
  textoSucesso: string;
  botaoSucesso: string;
  avisoPresencial?: string;
}

// ---------------------------------------------------------------- rastreamento

function sessaoUid(): string | null {
  try { return localStorage.getItem("neotec_sessao_uid"); } catch { return null; }
}

/** Dispara um evento uma vez só por carregamento de página (evita duplicar no Events Manager). */
function useUmaVez() {
  const disparados = useRef(new Set<string>());
  return (chave: string, fn: () => void) => {
    if (disparados.current.has(chave)) return;
    disparados.current.add(chave);
    fn();
  };
}

function BotaoWhatsapp({ href, onClick, className, children }: { href: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={className}>
      {children}
    </a>
  );
}

// ---------------------------------------------------------------- componente

export function FunilWizard({ config }: { config: ConfigFunil }) {
  const umaVez = useUmaVez();
  const [respostas, setRespostas] = useState<Respostas>({});
  const [indice, setIndice] = useState(0);
  const [bloqueado, setBloqueado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [concluido, setConcluido] = useState<{ whatsappUrl: string } | null>(null);
  const [consentimento, setConsentimento] = useState(false);
  // Neotec Empresas (Fase 283): instituição detectada pela UTM do anúncio + pergunta opcional de vínculo.
  const [instituicao, setInstituicao] = useState<InstituicaoCampanha | null>(null);
  const [vinculo, setVinculo] = useState<VinculoInstituicao | null>(null);
  const eventId = useMemo(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : ""), []);
  const formRef = useRef<HTMLDivElement>(null);
  const nomeFunil = NOME_FUNIL[config.funil];

  const etapas = config.etapas;
  const etapa = etapas[indice];
  const progresso = concluido ? 100 : Math.round((indice / etapas.length) * 100);
  const linkRapido = linkWhatsappComercial(MENSAGEM_RAPIDA[config.funil]);

  useEffect(() => {
    umaVez("view", () => metaPixelViewContentPagina(nomeFunil));
    // obterAtribuicaoCompleta guarda as UTMs/fbclid da 1ª visita (localStorage)
    const at = obterAtribuicaoCompleta();
    const primeira = obterPrimeiraVisita();
    setInstituicao(instituicaoPorUtm(at.utmCampaign, at.utmContent) ?? instituicaoPorUtm(primeira?.utmCampaign, primeira?.utmContent));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function cliqueWhatsapp(tipo: "rapido" | "agendar") {
    umaVez(`contact-${tipo}`, () => {
      metaPixelContact();
      rastrearEventoFunil("contact");
      metaPixelCustom("WhatsAppClique", { funil: config.funil, tipo });
      if (tipo === "agendar") metaPixelCustom("AgendamentoSolicitado", { funil: config.funil });
    });
  }

  function iniciouFormulario() {
    umaVez("inicio", () => {
      metaPixelCustom("InicioFormulario", { funil: config.funil });
      rastrearEventoFunil("funil_inicio");
    });
  }

  function responder(id: string, valor: Respostas[string], avancar = true) {
    iniciouFormulario();
    const novas = { ...respostas, [id]: valor };
    setRespostas(novas);
    setErro(null);
    if (avancar) proxima(novas);
  }

  function proxima(r: Respostas = respostas) {
    const atual = etapas[indice];
    if (atual.tipo === "simnao" && r[atual.id] === true && atual.seSim && !String(r[atual.seSim.id] ?? "").trim()) {
      return setErro("Informe o modelo do seu iPhone.");
    }
    if (atual.tipo === "texto" && !String(r[atual.id] ?? "").trim()) return setErro("Preencha para continuar.");
    if (atual.tipo === "multi" && !(r[atual.id] as string[] | undefined)?.length) return setErro("Escolha ao menos uma opção.");
    if (atual.tipo === "nome" && String(r.nome ?? "").trim().length < 2) return setErro("Informe seu nome.");
    const msgBloqueio = config.bloqueio?.(r, atual.id) ?? null;
    if (msgBloqueio) {
      metaPixelCustom("FunilSemRequisito", { funil: config.funil });
      return setBloqueado(msgBloqueio);
    }
    setIndice((i) => Math.min(i + 1, etapas.length - 1));
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function voltar() {
    setErro(null);
    setBloqueado(null);
    setIndice((i) => Math.max(0, i - 1));
  }

  async function enviar() {
    const telefone = normalizarTelefoneBR(String(respostas.whatsapp ?? ""));
    if (!telefone) return setErro("WhatsApp inválido. Use DDD + número, ex.: (34) 99999-9999.");
    if (!consentimento) return setErro("Para continuar, marque que concorda com o uso dos dados para o atendimento.");
    setErro(null);
    setEnviando(true);
    const nome = String(respostas.nome ?? "").trim();
    const lead = config.montarLead(respostas);
    const atribuicao = obterAtribuicaoCompleta();
    const { fbc, fbp } = obterFbcFbp(atribuicao.fbclid);
    const primeira = obterPrimeiraVisita();
    const resultado = await enviarLeadFunilAction({
      funil: config.funil,
      respostas: lead.respostas,
      nome,
      whatsapp: telefone,
      consentimento: true,
      eventId,
      atribuicao: {
        ...atribuicao, fbc, fbp, sessaoUid: sessaoUid(), pagina: window.location.pathname,
        primeiraVisitaEm: primeira?.em ?? null, primeiraUtmCampaign: primeira?.utmCampaign ?? null, primeiraUtmContent: primeira?.utmContent ?? null,
      },
      vinculoInstituicao: instituicao ? vinculo : null,
    }).catch(() => null);
    setEnviando(false);

    // Mesmo se o servidor falhar, a pessoa nunca fica sem caminho: o WhatsApp leva as respostas.
    const whatsappUrl = resultado?.success ? resultado.data.whatsappUrl : linkWhatsappComercial(mensagemWhatsapp(lead, nome));
    if (resultado && !resultado.success && /entrada mínima|modelo do iPhone/.test(resultado.error)) return setErro(resultado.error);
    if (resultado?.success) {
      umaVez("lead", () => {
        rastrearEventoFunil("lead");
        const qualificado = resultado.data.qualificado || leadQualificado(lead);
        metaPixelLeadComId({ contentName: nomeFunil, qualificado }, eventId);
        metaPixelCompleteRegistration({ contentName: nomeFunil }, eventId);
        metaPixelCustom("FormularioConcluido", { funil: config.funil });
        if (qualificado) metaPixelCustom("LeadQualificado", { funil: config.funil });
      });
    }
    setConcluido({ whatsappUrl });
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const opcaoClasse = (ativo: boolean) =>
    cn(
      "flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition-all active:scale-[0.99]",
      ativo ? "border-[#0B6FD8] bg-[#0B6FD8]/10 text-[#0E2A47] ring-2 ring-[#0B6FD8]/30" : "border-slate-200 bg-white text-slate-800 hover:border-[#0B6FD8]/50 hover:bg-slate-50",
    );

  return (
    <div className="min-h-screen bg-slate-50 pb-28 text-slate-900">
      {/* Topo */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0E2A47]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Image src="/logo-neotec.png" alt="Neotec" width={120} height={30} className="h-7 w-auto brightness-0 invert" priority />
          <BotaoWhatsapp href={linkRapido} onClick={() => cliqueWhatsapp("rapido")} className="flex items-center gap-1.5 rounded-full bg-[#8EDB2C] px-3.5 py-2 text-xs font-bold text-[#0E2A47] shadow-sm transition hover:brightness-105">
            <MessageCircle className="h-4 w-4" aria-hidden />WhatsApp
          </BotaoWhatsapp>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0E2A47] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0B6FD8]/40 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-[#8EDB2C]/20 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-5xl px-5 pb-16 pt-10 sm:pt-16">
          <p className="funil-entrada mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
            <Store className="h-3.5 w-3.5 text-[#8EDB2C]" aria-hidden />Neotec · Araguari - MG
          </p>
          <h1 className="funil-entrada font-display text-[2rem] font-bold leading-[1.1] tracking-tight sm:text-5xl">{config.titulo}</h1>
          <p className="funil-entrada mt-4 max-w-xl text-base text-white/75 sm:text-lg">{config.subtitulo}</p>
          <div className="funil-entrada mt-7 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => { iniciouFormulario(); formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#0B6FD8] px-7 text-base font-bold tracking-wide text-white shadow-[0_12px_30px_-10px_rgba(11,111,216,0.9)] transition hover:brightness-110">
              {config.cta}<ArrowRight className="h-5 w-5" aria-hidden />
            </button>
            <BotaoWhatsapp href={linkRapido} onClick={() => cliqueWhatsapp("rapido")} className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10">
              <MessageCircle className="h-5 w-5 text-[#8EDB2C]" aria-hidden />Prefere atendimento rápido? Chame no WhatsApp.
            </BotaoWhatsapp>
          </div>
          <ul className="mt-8 grid gap-2 text-sm text-white/80 sm:grid-cols-3">
            {config.destaques.map((d) => (
              <li key={d} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8EDB2C]" aria-hidden />{d}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Formulário */}
      <section className="mx-auto -mt-8 max-w-xl px-4" ref={formRef} style={{ scrollMarginTop: 72 }}>
        <div className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_20px_50px_-25px_rgba(14,42,71,0.35)] sm:p-7">
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{concluido ? "Pronto!" : bloqueado ? "Quase lá" : `Etapa ${indice + 1} de ${etapas.length}`}</span>
              <span>{progresso}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-[#0B6FD8] to-[#8EDB2C] transition-all duration-500" style={{ width: `${progresso}%` }} />
            </div>
          </div>

          {concluido ? (
            <div className="funil-entrada flex flex-col items-center gap-4 py-2 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#8EDB2C]/20"><Check className="h-7 w-7 text-[#3f7a0a]" aria-hidden /></span>
              <p className="text-base text-slate-700">{config.textoSucesso}</p>
              <BotaoWhatsapp href={concluido.whatsappUrl} onClick={() => cliqueWhatsapp("agendar")} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3 text-center text-base font-bold text-white shadow-[0_12px_30px_-12px_rgba(37,211,102,0.9)] transition hover:brightness-105">
                <MessageCircle className="h-5 w-5 shrink-0" aria-hidden />{config.botaoSucesso}
              </BotaoWhatsapp>
              <p className="text-xs text-slate-500">Suas respostas já vão escritas na mensagem. É só enviar.</p>
            </div>
          ) : bloqueado ? (
            <div className="funil-entrada flex flex-col gap-4 py-2 text-center">
              <p className="text-base text-slate-700">{bloqueado}</p>
              <button type="button" onClick={() => { setBloqueado(null); setErro(null); }} className="mx-auto flex items-center gap-1 text-sm font-medium text-[#0B6FD8] hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Revisar minhas respostas</button>
            </div>
          ) : (
            <div key={etapa.id} className="funil-entrada flex flex-col gap-3">
              <h2 className="font-display text-xl font-semibold leading-snug text-[#0E2A47]">{etapa.pergunta}</h2>
              {"ajuda" in etapa && etapa.ajuda && <p className="-mt-1 text-sm text-slate-500">{etapa.ajuda}</p>}

              {etapa.tipo === "opcoes" && etapa.opcoes.map((o) => (
                <button key={o.valor} type="button" className={opcaoClasse(respostas[etapa.id] === o.valor)} onClick={() => responder(etapa.id, o.valor)}>
                  {o.rotulo}<ArrowRight className="h-4 w-4 text-slate-400" aria-hidden />
                </button>
              ))}

              {etapa.tipo === "multi" && (() => {
                const marcadas = (respostas[etapa.id] as string[] | undefined) ?? [];
                return (
                  <>
                    <p className="-mt-1 text-sm text-slate-500">Escolha até {etapa.max} opções.</p>
                    {etapa.opcoes.map((o) => {
                      const ativo = marcadas.includes(o.valor);
                      const cheio = !ativo && marcadas.length >= etapa.max;
                      return (
                        <button key={o.valor} type="button" aria-pressed={ativo} disabled={cheio} className={cn(opcaoClasse(ativo), cheio && "cursor-not-allowed opacity-45")}
                          onClick={() => responder(etapa.id, ativo ? marcadas.filter((v) => v !== o.valor) : [...marcadas, o.valor], false)}>
                          {o.rotulo}
                          <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2", ativo ? "border-[#0B6FD8] bg-[#0B6FD8] text-white" : "border-slate-300")}>{ativo && <Check className="h-4 w-4" aria-hidden />}</span>
                        </button>
                      );
                    })}
                  </>
                );
              })()}

              {etapa.tipo === "simnao" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" className={opcaoClasse(respostas[etapa.id] === true)} onClick={() => responder(etapa.id, true, !etapa.seSim)}>Sim</button>
                    <button type="button" className={opcaoClasse(respostas[etapa.id] === false)} onClick={() => responder(etapa.id, false)}>Não</button>
                  </div>
                  {etapa.seSim && respostas[etapa.id] === true && (
                    <div className="funil-entrada flex flex-col gap-2 pt-2">
                      <label htmlFor={etapa.seSim.id} className="text-[15px] font-semibold text-[#0E2A47]">{etapa.seSim.pergunta}</label>
                      <input id={etapa.seSim.id} autoFocus value={String(respostas[etapa.seSim.id] ?? "")} onChange={(e) => responder(etapa.seSim!.id, e.target.value, false)}
                        onKeyDown={(e) => e.key === "Enter" && proxima()} placeholder={etapa.seSim.placeholder} maxLength={120}
                        className="h-14 rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" />
                    </div>
                  )}
                </>
              )}

              {(etapa.tipo === "texto" || etapa.tipo === "nome") && (
                <input autoFocus value={String(respostas[etapa.id] ?? "")} onChange={(e) => responder(etapa.id, e.target.value, false)} onKeyDown={(e) => e.key === "Enter" && proxima()}
                  placeholder={etapa.tipo === "nome" ? "Seu nome" : etapa.placeholder} maxLength={etapa.tipo === "nome" ? 80 : 120} autoComplete={etapa.tipo === "nome" ? "name" : "off"}
                  className="h-14 rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" aria-label={etapa.pergunta} />
              )}

              {etapa.tipo === "whatsapp" && (
                <>
                  <input autoFocus inputMode="tel" autoComplete="tel" value={formatarTelefoneBR(String(respostas.whatsapp ?? ""))}
                    onChange={(e) => { let d = e.target.value.replace(/\D/g, ""); if (d.length > 11 && d.startsWith("55")) d = d.slice(2); responder("whatsapp", d.slice(0, 11), false); }} onKeyDown={(e) => e.key === "Enter" && void enviar()}
                    placeholder="(34) 99999-9999" className="h-14 rounded-2xl border border-slate-300 px-4 text-lg tracking-wide outline-none focus:border-[#0B6FD8] focus:ring-2 focus:ring-[#0B6FD8]/25" aria-label="WhatsApp com DDD" />
                  {instituicao && (
                    <fieldset className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-3">
                      <legend className="px-1 text-[14px] font-semibold text-[#0E2A47]">
                        Você trabalha ou estuda nesta instituição? <span className="font-normal text-slate-500">(opcional)</span>
                      </legend>
                      <p className="text-xs text-slate-500">{instituicao.nome}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {VINCULOS_INSTITUICAO.map((v) => (
                          <button key={v.valor} type="button" aria-pressed={vinculo === v.valor} onClick={() => setVinculo(vinculo === v.valor ? null : v.valor)}
                            className={cn("min-h-[44px] rounded-xl border px-3 text-sm font-medium transition", vinculo === v.valor ? "border-[#0B6FD8] bg-[#0B6FD8]/10 text-[#0E2A47]" : "border-slate-200 bg-white text-slate-700")}>
                            {v.rotulo}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0B6FD8]" />
                    <span>
                      Concordo que a Neotec use meu nome, WhatsApp e estas respostas somente para entrar em contato sobre este atendimento (LGPD). Não pedimos CPF nem documentos aqui; consulta de condições e avaliação de aparelho são feitas pessoalmente na loja, e enviar este formulário não significa aprovação.
                    </span>
                  </label>
                </>
              )}

              {erro && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{erro}</p>}

              <div className="mt-1 flex items-center justify-between gap-3">
                {indice > 0 ? (
                  <button type="button" onClick={voltar} className="flex h-12 items-center gap-1 rounded-xl px-2 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" aria-hidden />Voltar</button>
                ) : <span />}
                {etapa.tipo === "whatsapp" ? (
                  <button type="button" disabled={enviando} onClick={() => void enviar()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0B6FD8] px-6 text-base font-bold text-white transition hover:brightness-110 disabled:opacity-60 sm:flex-none">
                    {enviando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}{enviando ? "Enviando..." : "Enviar"}
                  </button>
                ) : etapa.tipo !== "opcoes" && !(etapa.tipo === "simnao" && respostas[etapa.id] !== true) ? (
                  <button type="button" onClick={() => proxima()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0B6FD8] px-6 text-base font-bold text-white transition hover:brightness-110 sm:flex-none">
                    Continuar<ArrowRight className="h-5 w-5" aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {config.avisoPresencial && (
          <p className="mt-4 flex items-start justify-center gap-2 text-center text-sm text-slate-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0B6FD8]" aria-hidden />{config.avisoPresencial}</p>
        )}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Seus dados são usados só para este atendimento. Sem cadastro, sem senha.</p>
      </section>

      {/* WhatsApp sempre visível */}
      <BotaoWhatsapp href={concluido?.whatsappUrl ?? linkRapido} onClick={() => cliqueWhatsapp(concluido ? "agendar" : "rapido")}
        className="fixed bottom-4 left-4 right-4 z-40 flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-bold text-white shadow-[0_14px_34px_-10px_rgba(37,211,102,0.85)] sm:left-auto sm:w-auto sm:px-6">
        <MessageCircle className="h-5 w-5" aria-hidden />{concluido ? "Agendar pelo WhatsApp" : "Falar no WhatsApp"}
      </BotaoWhatsapp>
    </div>
  );
}
