"use client";

import { useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { ARAGUARI, CIDADES_ENTREGA, RAIO_ENTREGA_KM, faixaDistancia, type CidadeEntrega } from "@/services/loja/cidades-entrega";

/**
 * Mapa da área de entrega em mãos: Araguari no centro, anéis de 50/100/150 km
 * e cada cidade atendida na posição real (projeção simples lat/lng → km,
 * precisa o bastante numa área desse tamanho). Sem biblioteca de mapa nem
 * chave de API: é só SVG.
 */
const TAM = 340; // px do viewBox
const KM_POR_GRAU_LAT = 111.32;
const KM_POR_GRAU_LNG = 111.32 * Math.cos((ARAGUARI.lat * Math.PI) / 180);
const ESCALA = (TAM / 2 - 14) / RAIO_ENTREGA_KM; // px por km

function posicao(c: { lat: number; lng: number }) {
  const dx = (c.lng - ARAGUARI.lng) * KM_POR_GRAU_LNG;
  const dy = (c.lat - ARAGUARI.lat) * KM_POR_GRAU_LAT;
  return { x: TAM / 2 + dx * ESCALA, y: TAM / 2 - dy * ESCALA };
}

function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function MapaEntrega({ compacto = false }: { compacto?: boolean }) {
  const [ativa, setAtiva] = useState<CidadeEntrega | null>(null);
  const [busca, setBusca] = useState("");

  const filtradas = useMemo(() => {
    const t = normalizar(busca.trim());
    return t ? CIDADES_ENTREGA.filter((c) => normalizar(c.nome).includes(t)) : CIDADES_ENTREGA;
  }, [busca]);

  const grupos = useMemo(() => {
    const m = new Map<string, CidadeEntrega[]>();
    for (const c of filtradas) {
      const f = faixaDistancia(c.km);
      m.set(f, [...(m.get(f) ?? []), c]);
    }
    return Array.from(m.entries());
  }, [filtradas]);

  const centro = TAM / 2;

  return (
    <div className={compacto ? "flex flex-col gap-4" : "grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,380px)_1fr]"}>
      <div className="relative mx-auto w-full max-w-[380px]">
        <svg viewBox={`0 0 ${TAM} ${TAM}`} className="h-auto w-full" role="img" aria-label={`Mapa das cidades atendidas, até ${RAIO_ENTREGA_KM} km de Araguari`}>
          {[150, 100, 50].map((km, i) => (
            <circle key={km} cx={centro} cy={centro} r={km * ESCALA} fill={["#EEF4FF", "#E2ECFF", "#D3E2FF"][i]} stroke="#9DB8F2" strokeWidth={1} strokeDasharray={km === 150 ? "0" : "3 3"} />
          ))}
          {[50, 100, 150].map((km) => (
            <text key={km} x={centro + 4} y={centro - km * ESCALA + 11} fontSize={9} fill="#5A6B8C">{km} km</text>
          ))}
          <text x={centro} y={10} fontSize={9} textAnchor="middle" fill="#8090AA">N</text>
          <text x={14} y={centro - 4} fontSize={9} fill="#8090AA">GO ↑ · MG ↓</text>

          {CIDADES_ENTREGA.map((c) => {
            const p = posicao(c);
            const destacada = ativa?.nome === c.nome || (busca.trim() !== "" && filtradas.includes(c));
            return (
              <g key={c.nome} onMouseEnter={() => setAtiva(c)} onClick={() => setAtiva(c)} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={destacada ? 6 : 3.5} fill={c.uf === "GO" ? "#0F9D58" : "#1E5EFF"} stroke="#fff" strokeWidth={1.5} />
                {(c.km <= 60 || destacada || ["Uberlândia", "Uberaba", "Catalão", "Itumbiara", "Patrocínio", "Ituiutaba", "Caldas Novas", "Monte Carmelo"].includes(c.nome)) && (
                  <text x={p.x + 7} y={p.y + 3} fontSize={destacada ? 11 : 8.5} fontWeight={destacada ? 700 : 500} fill="#1B2433">{c.nome}</text>
                )}
              </g>
            );
          })}

          <circle cx={centro} cy={centro} r={8} fill="#E5484D" stroke="#fff" strokeWidth={2} />
          <text x={centro + 11} y={centro + 4} fontSize={11} fontWeight={700} fill="#1B2433">Araguari</text>
        </svg>
        <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#E5484D]" />Loja</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#1E5EFF]" />Minas</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#0F9D58]" />Goiás</span>
        </div>
        {ativa && (
          <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-center text-sm text-foreground">
            <MapPin className="mr-1 inline h-3.5 w-3.5 text-primary" />
            <strong>{ativa.nome}/{ativa.uf}</strong> — cerca de {ativa.km} km. Entregamos em mãos!
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procure sua cidade"
            className="h-11 w-full rounded-xl border border-black/[0.08] bg-white pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        {busca.trim() && filtradas.length === 0 && (
          <p className="rounded-xl bg-secondary px-3 py-2 text-sm text-foreground">
            {normalizar(busca).includes("araguari") ? "Araguari é a nossa casa: entregamos em qualquer bairro ou você retira na loja." : "Essa cidade passa dos 150 km. Chama a gente no WhatsApp que vemos o que dá pra fazer."}
          </p>
        )}
        {grupos.map(([faixa, lista]) => (
          <div key={faixa}>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{faixa}</p>
            <div className="flex flex-wrap gap-1.5">
              {lista.map((c) => (
                <button
                  key={c.nome} type="button" onClick={() => setAtiva(c)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${ativa?.nome === c.nome ? "border-primary bg-primary text-primary-foreground" : "border-black/[0.08] bg-white text-foreground hover:border-primary"}`}
                >
                  {c.nome} <span className="opacity-60">{c.uf}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
