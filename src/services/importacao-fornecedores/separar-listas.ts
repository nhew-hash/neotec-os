/**
 * "Colar várias listas de uma vez" (pedido do dono, 02/01/2027: "posta todos
 * da Realeza"). Separa o texto colado em uma lista por mensagem:
 *  - Várias mensagens copiadas juntas do WhatsApp vêm com um cabeçalho em
 *    cada uma ("[02/01/2027, 10:15] Realeza: ..." ou "[10:15, 02/01/2027] ...").
 *  - Ou o dono separa à mão com uma linha só de "---".
 *  - Sem nada disso, é uma lista só.
 */
const CABECALHO_WHATSAPP = /^\[(?=[^\]]*\d{1,2}[:h]\d{2})(?=[^\]]*\d{1,2}\/\d{1,2})[^\]\n]{4,40}\]\s*[^:\n]{1,80}:[ \t]?/gm;
const SEPARADOR_MANUAL = /^\s*(?:-{3,}|={3,}|_{3,})\s*$/m;

export function separarListasColadas(texto: string): string[] {
  const t = texto.replace(/\r\n?/g, "\n").trim();
  if (!t) return [];
  let partes: string[];
  const cabecalhos = [...t.matchAll(CABECALHO_WHATSAPP)];
  if (cabecalhos.length > 0) {
    partes = [];
    const antes = t.slice(0, cabecalhos[0].index).trim();
    if (antes) partes.push(antes);
    cabecalhos.forEach((m, i) => {
      const ini = (m.index ?? 0) + m[0].length;
      const fim = i + 1 < cabecalhos.length ? cabecalhos[i + 1].index : t.length;
      partes.push(t.slice(ini, fim));
    });
  } else if (SEPARADOR_MANUAL.test(t)) {
    partes = t.split(new RegExp(SEPARADOR_MANUAL.source, "gm"));
  } else {
    partes = [t];
  }
  return partes.map((p) => p.trim()).filter((p) => p.length >= 10);
}
