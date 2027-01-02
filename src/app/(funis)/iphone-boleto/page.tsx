import type { Metadata } from "next";
import { BoletoSimulador } from "@/components/funis/boleto-simulador";
import { fotosPorModeloBoleto } from "@/services/funis/fotos-modelos";

export const revalidate = 600;

const titulo = "iPhone no boleto em Araguari | Neotec";
const descricao = "Conquiste seu iPhone com pagamento mensal: parcelas a partir de R$ 300 e entrada a partir de R$ 600. Simule e agende seu atendimento presencial na Neotec, em Araguari.";

export const metadata: Metadata = {
  title: titulo,
  description: descricao,
  openGraph: { title: titulo, description: descricao, images: ["/logo-neotec.png"] },
};

export default async function Pagina({ searchParams }: { searchParams: Promise<{ modelo?: string }> }) {
  const [{ modelo }, fotos] = await Promise.all([searchParams, fotosPorModeloBoleto()]);
  return <BoletoSimulador fotos={fotos} modeloInicial={modelo ?? null} />;
}
