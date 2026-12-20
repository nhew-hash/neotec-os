import type { Metadata } from "next";
import { FunilTroqueSeuIphone } from "@/components/funis/funis-config";

export const metadata: Metadata = {
  title: "Troque seu iPhone usado | Neotec",
  description: "Use seu iPhone usado como parte do pagamento. Avaliação presencial na Neotec, em Araguari.",
  openGraph: { title: "Troque seu iPhone usado | Neotec", description: "Use seu iPhone usado como parte do pagamento. Avaliação presencial na Neotec, em Araguari.", images: ["/logo-neotec.png"] },
};

export default function Pagina() {
  return <FunilTroqueSeuIphone />;
}
