import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, ChevronDown, X } from "lucide-react";
import { CAUCAO_MINIMO_PLANO, formatarReais, menorParcela } from "@/config/boleto";
import { carregarTabelaPlanoSeguro } from "@/services/loja/plano-mensal.service";
import { fotosPorModeloBoleto } from "@/services/funis/fotos-modelos";
import { CalculadoraBoleto } from "./calculadora-boleto";
import type { HomeSecao } from "@/types";

/** Número real de aparelhos entregues — mesmo texto do funil do boleto. */
export const APARELHOS_ENTREGUES_LOJA = "Mais de 50";

type Cfg = Record<string, unknown>;
const txt = (c: Cfg, k: string, padrao: string) => (typeof c[k] === "string" && (c[k] as string).trim() ? (c[k] as string) : padrao);

/** Parcela mínima da tabela do Crediário, ou nada se a tabela não veio. */
async function textoParcelaMinima(): Promise<string | null> {
  const p = menorParcela(await carregarTabelaPlanoSeguro());
  return p ? formatarReais(p) : null;
}

const beneficiosPadrao = (_parcelaMin: string | null) => [
  // Regra do dono (02/01/2027): na faixa fala o caução mínimo, pra ninguém ler os R$ 300 da parcela como entrada.
  `iPhone seminovo no boleto: caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}`,
  "12x sem juros no cartão",
  "Seu usado vale como entrada",
  "Garantia Neotec",
  "Assistência técnica própria",
  "Entrega em mãos em até 150 km",
];

/** Faixa que rola de lado com os diferenciais. */
export async function BlocoFaixaBeneficios({ secao }: { secao: HomeSecao }) {
  const itens = Array.isArray(secao.configuracao.itens) && (secao.configuracao.itens as unknown[]).every((x) => typeof x === "string")
    ? (secao.configuracao.itens as string[])
    : beneficiosPadrao(await textoParcelaMinima());
  return (
    <div className="overflow-hidden border-y border-border bg-[#0E2A47] py-3.5 text-white">
      <div className="funil-marquee flex w-max gap-10 whitespace-nowrap text-sm font-semibold">
        {[0, 1].map((k) => (
          <div key={k} className="flex gap-10" aria-hidden={k === 1}>
            {itens.map((t) => (
              <span key={t} className="flex items-center gap-2.5"><span className="h-1.5 w-1.5 rounded-full bg-[#8EDB2C]" />{t}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** "Quanto fica a parcela do seu iPhone?" — leva pro simulador do boleto. */
export async function BlocoSimuladorBoleto({ secao }: { secao: HomeSecao }) {
  const fotos = await fotosPorModeloBoleto();
  const c = secao.configuracao;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:py-14">
      <CalculadoraBoleto
        fotos={fotos}
        titulo={txt(c, "titulo", "Quanto fica a parcela do seu iPhone?")}
        entregues={APARELHOS_ENTREGUES_LOJA}
      />
    </section>
  );
}

const PASSOS_PADRAO: [string, string][] = [
  ["Escolha seu iPhone", "Veja o catálogo ou simule a parcela no boleto. Lacrados e seminovos revisados."],
  ["Fale com a gente", "Tire dúvidas e agende pelo WhatsApp. Suas escolhas já vão na mensagem."],
  ["Confira na loja", `Você vê o aparelho, avaliamos seu usado e fecha a condição. No boleto, caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)}.`],
  ["Sai com ele na mão", "Pix, cartão em até 12x sem juros ou boleto mensal. Com garantia Neotec."],
];

export function BlocoComoFunciona({ secao }: { secao: HomeSecao }) {
  const c = secao.configuracao;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-14">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0B6FD8]">Como funciona</p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{txt(c, "titulo", "Do catálogo ao iPhone na sua mão")}</h2>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PASSOS_PADRAO.map(([t, d], i) => (
          <li key={t} className="rounded-3xl border border-border bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="font-display text-5xl font-bold text-[#8EDB2C]">{i + 1}</span>
            <p className="mt-3 font-display text-lg font-semibold text-foreground">{t}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BlocoComparacao({ secao }: { secao: HomeSecao }) {
  const c = secao.configuracao;
  const colunas: { titulo: string; itens: string[]; destaque?: boolean }[] = [
    { titulo: "Loja sem assistência", itens: ["Procedência difícil de conferir", "Garantia na base da conversa", "Problema? Você se vira"] },
    { titulo: "Só no cartão", itens: ["Prende o limite do cartão", "Precisa de limite alto", "Quem não tem cartão fica de fora"] },
    { titulo: "Neotec", destaque: true, itens: ["Aparelho revisado pela nossa assistência", "Garantia Neotec de verdade", "Pix, cartão 12x sem juros ou boleto", "Seu usado entra como parte do pagamento"] },
  ];
  return (
    <section className="bg-[#0E2A47] py-16 text-white">
      <div className="mx-auto w-full max-w-6xl px-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8EDB2C]">Compare antes de decidir</p>
        <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">{txt(c, "titulo", "Comprar iPhone com quem conserta iPhone faz diferença.")}</h2>
        <div className="mt-8 grid gap-3 lg:grid-cols-3">
          {colunas.map((col) => (
            <div key={col.titulo} className={col.destaque ? "rounded-3xl bg-gradient-to-br from-[#0B6FD8] to-[#0a57ad] p-6 shadow-2xl ring-2 ring-[#8EDB2C]/60" : "rounded-3xl border border-white/10 bg-white/5 p-6"}>
              <p className="font-display text-lg font-semibold">{col.titulo}</p>
              <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                {col.itens.map((i) => (
                  <li key={i} className="flex items-start gap-2">
                    {col.destaque ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8EDB2C]" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-white/40" aria-hidden />}
                    <span className={col.destaque ? "text-white" : "text-white/70"}>{i}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 flex items-center gap-2 text-sm text-white/80"><BadgeCheck className="h-5 w-5 text-[#8EDB2C]" aria-hidden /><strong className="text-white">{APARELHOS_ENTREGUES_LOJA}</strong> aparelhos entregues</p>
      </div>
    </section>
  );
}

const duvidasPadrao = (parcelaMin: string | null): [string, string][] => [
  ["Como funciona o iPhone no boleto?", `É pra iPhone seminovo revisado: você escolhe o modelo, paga um caução a partir de ${formatarReais(CAUCAO_MINIMO_PLANO)} (seu iPhone usado pode entrar no caução) e depois paga por mês, sem usar o cartão. Cada modelo tem o seu caução e a sua parcela${parcelaMin ? `, e as parcelas começam em ${parcelaMin}/mês` : ""}.`],
  ["Posso parcelar no cartão?", "Sim, em até 12x sem juros. Acima disso, com as taxas da maquininha. No Pix você paga o menor preço."],
  ["Meu iPhone usado entra no pagamento?", "Entra. A avaliação é feita na loja e o valor vira entrada ou desconto no novo."],
  ["Os aparelhos têm garantia?", "Sim. Todo aparelho sai com garantia Neotec, revisado pela nossa assistência técnica."],
  ["Vocês entregam?", "Entregamos em mãos em até 150 km de Araguari: você confere e paga na hora. Ou retire na loja."],
  ["Qual a diferença entre lacrado e seminovo?", "Lacrado é novo, na caixa. Seminovo é usado, revisado e testado pela nossa assistência, com bateria informada."],
];

export async function BlocoDuvidas({ secao }: { secao: HomeSecao }) {
  const c = secao.configuracao;
  const DUVIDAS_PADRAO = duvidasPadrao(await textoParcelaMinima());
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-14">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0B6FD8]">Tire suas dúvidas</p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground">{txt(c, "titulo", "Ficou alguma dúvida?")}</h2>
      <div className="mt-6 divide-y divide-border rounded-3xl border border-border bg-white">
        {DUVIDAS_PADRAO.map(([q, a]) => (
          <details key={q} className="group p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground">
              {q}<ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <Link href="/iphone-boleto" className="flex h-14 items-center gap-2 rounded-full bg-[#0B6FD8] px-8 font-semibold text-white shadow-lg shadow-[#0B6FD8]/25 transition hover:brightness-110">
          Simular minha parcela<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
