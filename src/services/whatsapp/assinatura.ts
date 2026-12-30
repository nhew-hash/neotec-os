/**
 * Assinatura das mensagens do WhatsApp da Neotec (regra do dono, 30/12):
 * cada mensagem que sai pro cliente vai com quem está atendendo na
 * primeira linha, em negrito — "*Aline:*" pra IA, "*Julya:*", "*Nhew:*".
 *
 * Só assina o que passa pelo sistema (IA e painel do Neotec OS). O que a
 * equipe digita direto no celular/WhatsApp Web sai sem passar por aqui.
 */

/** Nome da IA no atendimento. */
export const NOME_ASSINATURA_IA = "Aline";

/** Login "Administrador" do sistema é o do dono. */
const NOME_ASSINATURA_ADMIN = "Nhew";

const ASSINATURA_NO_INICIO = /^\s*\*[^*\n]{1,30}:\*[ \t]*\n+/;

/** Põe "*Nome:*" na primeira linha. Se o texto já vier assinado, troca pela assinatura certa (nunca duplica). */
export function assinarMensagem(nome: string | null | undefined, texto: string): string {
  const limpo = texto.replace(ASSINATURA_NO_INICIO, "");
  const n = nome?.trim();
  if (!n) return limpo;
  return `*${n}:*\n${limpo}`;
}

/** Nome que assina as mensagens de um usuário do painel: o primeiro nome dele. */
export function nomeAssinaturaUsuario(usuario: { nome?: string | null; cargo?: string | null } | null | undefined): string | null {
  const nome = usuario?.nome?.trim();
  if (!nome) return null;
  if (/^administrador$/i.test(nome)) return NOME_ASSINATURA_ADMIN;
  if (nome.includes("@")) return null;
  const primeiro = nome.split(/\s+/)[0];
  return primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
}
