"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { Search, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Produto } from "@/types";
import { CATEGORIAS_APARELHO, normalizarNomeModelo } from "@/utils/modelo";

/**
 * Busca de modelo do catálogo: digita qualquer pedaço ("14 pro", "redmi 15")
 * e escolhe. Antes era um Select com os 176 produtos (perfumes inclusive) e
 * sem busca — impossível achar o modelo no celular.
 */
export function BuscaModelo({
  produtos, value, onChange, placeholder = "Digite o modelo (ex: 14 pro max)",
}: { produtos: Pick<Produto, "id" | "nome" | "categoria">[]; value: string; onChange: (id: string) => void; placeholder?: string }) {
  const [termo, setTermo] = useState("");
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selecionado = produtos.find((p) => p.id === value) ?? null;

  // Só aparelhos e sem nomes repetidos ("iphone 14" e "iPhone 14" viram um só).
  const aparelhos = useMemo(() => {
    const vistos = new Set<string>();
    return produtos
      .filter((p) => CATEGORIAS_APARELHO.has(p.categoria) || p.id === value)
      .filter((p) => {
        const k = normalizarNomeModelo(p.nome);
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
      });
  }, [produtos, value]);

  const resultados = useMemo(() => {
    const palavras = normalizarNomeModelo(termo).split(" ").filter(Boolean);
    if (palavras.length === 0) return aparelhos.slice(0, 50);
    return aparelhos
      .filter((p) => {
        const nome = normalizarNomeModelo(p.nome);
        return palavras.every((w) => nome.includes(w));
      })
      .slice(0, 50);
  }, [aparelhos, termo]);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  if (selecionado && !aberto) {
    return (
      <div className="flex h-10 items-center justify-between rounded-md border border-border bg-secondary/40 px-3 text-sm">
        <span className="flex items-center gap-2 text-foreground"><Check className="h-4 w-4 text-success" />{selecionado.nome}</span>
        <button type="button" onClick={() => { onChange(""); setTermo(""); setAberto(true); }} className="text-muted-foreground hover:text-foreground" aria-label="Trocar modelo">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={termo}
        onChange={(e) => { setTermo(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)}
        placeholder={placeholder}
        className="pl-9"
        autoComplete="off"
      />
      {aberto && (
        <div className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-lg">
          {resultados.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum modelo com esse nome. Use o botão &quot;Novo&quot; pra cadastrar.</p>
          ) : (
            resultados.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { onChange(p.id); setAberto(false); setTermo(""); }}
                className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm hover:bg-secondary"
              >
                <span className="text-foreground">{p.nome}</span>
                <span className="text-xs text-muted-foreground">{p.categoria}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
