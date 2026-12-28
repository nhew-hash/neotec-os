import type { Metadata } from "next";
import { FunilIphoneBoleto } from "@/components/funis/funis-config";

export const metadata: Metadata = {
  title: "iPhone no boleto em Araguari | Neotec",
  description: "Conquiste seu iPhone pagando por mês, com entrada a partir de R$ 600. Análise pelo WhatsApp e retirada na Neotec, em Araguari.",
  openGraph: { title: "iPhone no boleto em Araguari | Neotec", description: "Conquiste seu iPhone pagando por mês, com entrada a partir de R$ 600. Análise pelo WhatsApp e retirada na Neotec, em Araguari.", images: ["/logo-neotec.png"] },
};

export default function Pagina() {
  return <FunilIphoneBoleto />;
}
