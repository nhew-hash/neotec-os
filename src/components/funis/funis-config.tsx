"use client";

import { FunilWizard, type ConfigFunil, type Respostas } from "./funil-wizard";
import {
  boletoAtendeRequisito, DIFERENCA_TROCA, ENTRADA_BOLETO, ENTRADA_QUERO, MAX_PAGAMENTOS, MENSAGEM_SEM_REQUISITO_BOLETO,
  MENSAL_BOLETO, MODELOS_BOLETO, MODELOS_QUERO, MODELOS_TROCA, OBJETIVO_QUERO, PAGAMENTO_QUERO,
} from "@/services/funis/funis";

const s = (r: Respostas, k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");

const BOLETO: ConfigFunil = {
  funil: "iphone_boleto",
  titulo: "Seu próximo iPhone está mais perto do que você imagina!",
  subtitulo: "Conquiste seu iPhone pagando por mês, com entrada a partir de R$ 600. A análise é feita pelo WhatsApp, sem sair de casa, e na loja você vem só para fechar e pegar o aparelho.",
  cta: "QUERO MEU IPHONE",
  destaques: ["Entrada a partir de R$ 600", "Análise pelo WhatsApp, resultado no mesmo dia", "Locação sem consulta ao SPC"],
  etapas: [
    { id: "entrada", tipo: "opcoes", pergunta: "Quanto você consegue dar de entrada?", opcoes: ENTRADA_BOLETO },
    { id: "temUsado", tipo: "simnao", pergunta: "Você possui um iPhone usado para dar como entrada?", seSim: { id: "modeloUsado", pergunta: "Qual é o modelo do seu iPhone?", placeholder: "Ex.: iPhone 12 Pro Max 128 GB" } },
    { id: "mensal", tipo: "opcoes", pergunta: "Quanto você consegue pagar mensalmente?", opcoes: MENSAL_BOLETO },
    { id: "modeloDesejado", tipo: "opcoes", pergunta: "Qual modelo deseja adquirir?", opcoes: MODELOS_BOLETO },
    { id: "nome", tipo: "nome", pergunta: "Qual é o seu nome?" },
    { id: "whatsapp", tipo: "whatsapp", pergunta: "Qual é seu WhatsApp?" },
  ],
  montarLead: (r) => ({
    funil: "iphone_boleto",
    respostas: { entrada: s(r, "entrada"), temUsado: r.temUsado === true, modeloUsado: r.temUsado === true ? s(r, "modeloUsado").trim() : undefined, mensal: s(r, "mensal"), modeloDesejado: s(r, "modeloDesejado") },
  }),
  // Regra dos R$ 600: decidida assim que se sabe se tem iPhone usado.
  bloqueio: (r, etapaId) =>
    etapaId === "temUsado" && !boletoAtendeRequisito({ entrada: s(r, "entrada"), temUsado: r.temUsado === true, modeloUsado: s(r, "modeloUsado") })
      ? MENSAGEM_SEM_REQUISITO_BOLETO
      : null,
  textoSucesso: "Perfeito! Recebemos suas informações. Chame a gente no WhatsApp: fazemos a sua análise por lá e o resultado sai no mesmo dia.",
  botaoSucesso: "FAZER MINHA ANÁLISE PELO WHATSAPP",
  avisoPresencial: "A análise de crédito é feita pelo WhatsApp, com a sua autorização. O iPhone usado é avaliado na loja. Enviar o formulário não é aprovação.",
};

const QUERO: ConfigFunil = {
  funil: "quero_meu_iphone",
  titulo: "Encontre seu próximo iPhone na Neotec!",
  subtitulo: "Escolha seu aparelho, conheça nossas condições e encontre a melhor forma de conquistar seu próximo iPhone.",
  cta: "ENCONTRAR MEU IPHONE",
  destaques: ["Pix, cartão ou pagamento mensal", "Aceitamos seu iPhone na troca", "Loja física em Araguari"],
  etapas: [
    { id: "objetivo", tipo: "opcoes", pergunta: "O que você deseja fazer?", opcoes: OBJETIVO_QUERO },
    { id: "possuiIphone", tipo: "simnao", pergunta: "Você já possui um iPhone?", seSim: { id: "modeloAtual", pergunta: "Qual modelo você possui?", placeholder: "Ex.: iPhone 11 64 GB" } },
    { id: "entrada", tipo: "opcoes", pergunta: "Quanto você tem disponível para entrada?", opcoes: ENTRADA_QUERO },
    { id: "pagamentos", tipo: "multi", pergunta: "Qual forma de pagamento prefere?", opcoes: PAGAMENTO_QUERO, max: MAX_PAGAMENTOS },
    { id: "modeloDesejado", tipo: "opcoes", pergunta: "Qual modelo deseja adquirir?", opcoes: MODELOS_QUERO },
    { id: "nome", tipo: "nome", pergunta: "Qual é o seu nome?" },
    { id: "whatsapp", tipo: "whatsapp", pergunta: "Qual é seu WhatsApp?" },
  ],
  montarLead: (r) => ({
    funil: "quero_meu_iphone",
    respostas: {
      objetivo: s(r, "objetivo"), possuiIphone: r.possuiIphone === true, modeloAtual: r.possuiIphone === true ? s(r, "modeloAtual").trim() : undefined,
      entrada: s(r, "entrada"), pagamentos: (r.pagamentos as string[] | undefined) ?? [], modeloDesejado: s(r, "modeloDesejado"),
    },
  }),
  textoSucesso: "Perfeito! Recebemos suas informações. Agora é só chamar a gente no WhatsApp para conhecer os aparelhos e as condições.",
  botaoSucesso: "FALAR COM A NEOTEC PELO WHATSAPP",
  avisoPresencial: "Condições de pagamento mensal e avaliação de usado são feitas pessoalmente na loja.",
};

const TROCA: ConfigFunil = {
  funil: "troque_seu_iphone",
  titulo: "Seu iPhone usado pode ser o começo de um novo!",
  subtitulo: "Quer trocar de iPhone? Venha conhecer as opções da Neotec e faça uma avaliação presencial do seu aparelho.",
  cta: "QUERO AVALIAR MEU IPHONE",
  destaques: ["Seu usado vale como parte do pagamento", "Avaliação na hora, na sua frente", "Você paga só a diferença"],
  etapas: [
    { id: "modeloAtual", tipo: "texto", pergunta: "Qual modelo de iPhone você possui?", placeholder: "Ex.: iPhone 13 128 GB" },
    { id: "modeloDesejado", tipo: "opcoes", pergunta: "Qual modelo deseja adquirir?", opcoes: MODELOS_TROCA },
    { id: "diferenca", tipo: "opcoes", pergunta: "Quanto pretende investir na diferença?", opcoes: DIFERENCA_TROCA },
    { id: "nome", tipo: "nome", pergunta: "Qual é o seu nome?" },
    { id: "whatsapp", tipo: "whatsapp", pergunta: "Qual é seu WhatsApp?" },
  ],
  montarLead: (r) => ({ funil: "troque_seu_iphone", respostas: { modeloAtual: s(r, "modeloAtual").trim(), modeloDesejado: s(r, "modeloDesejado"), diferenca: s(r, "diferenca") } }),
  textoSucesso: "Perfeito! Recebemos suas informações. Agora vamos agendar a avaliação presencial do seu iPhone na Neotec.",
  botaoSucesso: "AGENDAR MINHA AVALIAÇÃO PELO WHATSAPP",
  avisoPresencial: "A avaliação do seu iPhone é feita exclusivamente de forma presencial, na loja.",
};

export function FunilIphoneBoleto() { return <FunilWizard config={BOLETO} />; }
export function FunilQueroMeuIphone() { return <FunilWizard config={QUERO} />; }
export function FunilTroqueSeuIphone() { return <FunilWizard config={TROCA} />; }
