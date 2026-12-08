"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tag, Plus, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { alterarEtiquetaConversaAction } from "@/services/whatsapp/etiquetas.actions";
import { corEtiqueta, type EtiquetaWhatsapp } from "@/services/whatsapp/etiquetas.cores";

/**
 * Faixa de etiquetas do WhatsApp Business no topo da conversa. Mostra as que
 * a conversa tem e deixa colocar/tirar — vai para o WhatsApp (celular da loja
 * fica igual) e para o card do cliente no CRM.
 */
export function EtiquetasConversa({ conversaId, etiquetas, aplicadas }: { conversaId: string; etiquetas: EtiquetaWhatsapp[]; aplicadas: string[] }) {
  const router = useRouter();
  const [abertas, setAbertas] = useState(false);
  const [atuais, setAtuais] = useState<string[]>(aplicadas);
  const [pendente, setPendente] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (etiquetas.length === 0) return null;

  function alternar(id: string) {
    const acao = atuais.includes(id) ? "remover" : "adicionar";
    setErro(null);
    setPendente(id);
    startTransition(async () => {
      const r = await alterarEtiquetaConversaAction(conversaId, id, acao);
      setPendente(null);
      if (!r.success) return setErro(r.error);
      setAtuais((prev) => (acao === "adicionar" ? [...prev, id] : prev.filter((x) => x !== id)));
      router.refresh();
    });
  }

  const visiveis = etiquetas.filter((e) => atuais.includes(e.id));

  return (
    <div className="relative flex flex-wrap items-center gap-1.5 border-b border-border bg-card px-3 py-1.5">
      <Tag className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      {visiveis.length === 0 && <span className="text-xs text-muted-foreground">Sem etiqueta</span>}
      {visiveis.map((e) => (
        <span key={e.id} className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-foreground" style={{ backgroundColor: `${corEtiqueta(e.cor)}33` }}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: corEtiqueta(e.cor) }} />{e.nome}
        </span>
      ))}
      <button type="button" onClick={() => setAbertas((v) => !v)} className="flex h-6 items-center gap-1 rounded-full border border-dashed border-border px-2 text-[11px] text-muted-foreground hover:text-foreground" aria-expanded={abertas}>
        <Plus className="h-3 w-3" />Etiquetar
      </button>
      {erro && <span className="text-[11px] text-danger">{erro}</span>}
      {abertas && (
        <div className="absolute left-3 top-full z-30 mt-1 w-60 rounded-lg border border-border bg-popover p-1 shadow-lg">
          {etiquetas.map((e) => {
            const marcada = atuais.includes(e.id);
            return (
              <button key={e.id} type="button" onClick={() => alternar(e.id)} disabled={pendente !== null}
                className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-secondary disabled:opacity-60")}>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: corEtiqueta(e.cor) }} />
                <span className="flex-1 truncate">{e.nome}</span>
                {pendente === e.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : marcada ? <Check className="h-3.5 w-3.5 text-success" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
