import type { Metadata } from "next";
import { FunilQueroMeuIphone } from "@/components/funis/funis-config";

export const metadata: Metadata = {
  title: "Quero meu iPhone | Neotec",
  description: "Encontre seu próximo iPhone na Neotec: Pix, cartão, pagamento mensal ou troca do seu usado.",
  openGraph: { title: "Quero meu iPhone | Neotec", description: "Encontre seu próximo iPhone na Neotec: Pix, cartão, pagamento mensal ou troca do seu usado.", images: ["/logo-neotec.png"] },
};

export default function Pagina() {
  return <FunilQueroMeuIphone />;
}
