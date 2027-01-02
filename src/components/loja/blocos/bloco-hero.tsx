"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HeroSlide } from "@/types";

/**
 * Imagem desktop e mobile são campos separados de propósito — cada
 * slide pode ter uma composição diferente pra tela cheia (retrato no
 * celular, paisagem no desktop), não é a mesma imagem redimensionada.
 * Sem imagem cadastrada, cai pro fundo com textura (mesmo tratamento
 * visual que a home já tinha antes do CMS existir) — nesse caso o
 * bloco fica bem mais baixo (py-20, sem forçar aspect-ratio de foto),
 * já que não tem imagem pra preencher o espaço todo.
 *
 * Navegação é só automática (troca sozinha a cada 6s) — sem setas nem
 * pontinhos, pedido explícito pra deixar mais limpo.
 */
export function BlocoHero({ slides }: { slides: HeroSlide[] }) {
  const [indiceAtual, setIndiceAtual] = useState(0);
  // Troca automática pausa com o mouse/foco em cima do banner e não roda pra
  // quem pediu menos movimento no aparelho (acessibilidade).
  const [pausado, setPausado] = useState(false);
  const [menosMovimento, setMenosMovimento] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMenosMovimento(mq.matches);
    const aoMudar = (e: MediaQueryListEvent) => setMenosMovimento(e.matches);
    mq.addEventListener("change", aoMudar);
    return () => mq.removeEventListener("change", aoMudar);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || pausado || menosMovimento) return;
    const timer = setInterval(() => setIndiceAtual((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length, pausado, menosMovimento]);

  if (slides.length === 0) return null;
  const slide = slides[indiceAtual];
  const temImagem = Boolean(slide.imagem_desktop_url || slide.imagem_mobile_url);
  const temTextoSobreposto = Boolean(slide.titulo || slide.subtitulo || (slide.texto_botao && slide.link_botao));
  // O texto da arte fica dentro da imagem: sem título cadastrado, a imagem
  // precisa de um nome pra leitor de tela.
  const altImagem = temTextoSobreposto ? "" : slide.titulo || "Neotec: iPhone, iPad e assistência técnica em Araguari";
  const ehPrimeiro = indiceAtual === 0;

  return (
    <section
      aria-roledescription={slides.length > 1 ? "carrossel" : undefined}
      aria-label="Destaques da Neotec"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className={`relative flex items-center overflow-hidden px-4 text-center ${
        temImagem ? "aspect-[4/5] bg-[#0E2A47] py-16 sm:aspect-[2/1] sm:max-h-[640px] sm:w-full sm:py-32" : "bg-gradient-to-b from-[#F7F9FC] to-white py-20"
      }`}
    >
      {temImagem ? (
        <>
          {slide.imagem_desktop_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={slide.imagem_desktop_url} alt={altImagem} fetchPriority={ehPrimeiro ? "high" : "auto"} className="absolute inset-0 hidden h-full w-full object-contain sm:block" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.imagem_mobile_url ?? slide.imagem_desktop_url ?? ""} alt={altImagem} fetchPriority={ehPrimeiro ? "high" : "auto"} className="absolute inset-0 h-full w-full object-cover sm:hidden" />
          {temTextoSobreposto && <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/25 to-transparent" />}
          {/* Arte com o botão desenhado na própria imagem (ex.: "Explore agora"):
              com link cadastrado e sem botão, o banner inteiro vira o link. */}
          {!temTextoSobreposto && slide.link_botao && (
            <Link
              href={slide.link_botao}
              aria-label={altImagem}
              className="absolute inset-0 z-10 outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary"
            />
          )}
        </>
      ) : (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "radial-gradient(circle, #0B0D12 1px, transparent 1px)", backgroundSize: "28px 28px" }}
        />
      )}

      <div className="relative w-full animate-reveal-up" key={slide.id}>
        {slide.titulo && (
          <h1 className={`mx-auto max-w-3xl text-balance font-display text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-7xl ${temImagem ? "text-white" : "text-foreground"}`}>
            {slide.titulo}
          </h1>
        )}
        {slide.subtitulo && (
          <p className={`mx-auto mt-6 max-w-md text-sm leading-relaxed sm:text-lg ${temImagem ? "text-white/80" : "text-muted-foreground"}`}>
            {slide.subtitulo}
          </p>
        )}
        {slide.texto_botao && slide.link_botao && (
          <div className="mt-10 flex items-center justify-center">
            <Button asChild size="xl" pill className="shadow-xl shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:bg-primary">
              <Link href={slide.link_botao}>
                {slide.texto_botao}<ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
