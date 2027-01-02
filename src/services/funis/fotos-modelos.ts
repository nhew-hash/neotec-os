import "server-only";
import { listarProdutosLoja } from "@/services/loja/loja-publica.service";
import { modeloBoletoPorNome } from "@/config/boleto";

/**
 * Uma foto por modelo da tabela do boleto, tirada do próprio catálogo da
 * loja (1ª foto do 1º produto com aquele nome). Sem foto, o funil mostra um
 * ícone — nunca quebra por falta de imagem.
 */
export async function fotosPorModeloBoleto(): Promise<Record<string, string>> {
  const produtos = await listarProdutosLoja().catch(() => []);
  const fotos: Record<string, string> = {};
  for (const p of produtos) {
    const modelo = modeloBoletoPorNome(p.nome);
    // Prefere a foto marcada como principal; senão a 1ª do produto.
    const foto = p.fotos?.find((f) => /principal/i.test(f)) ?? p.fotos?.[0];
    if (modelo && foto && !fotos[modelo.valor]) fotos[modelo.valor] = foto;
  }
  return fotos;
}
