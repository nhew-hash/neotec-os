"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { definirEtapaDaEtiquetaAction, sincronizarEtiquetasAction } from "@/services/whatsapp/etiquetas.actions";
import { corEtiqueta, type EtiquetaWhatsapp } from "@/services/whatsapp/etiquetas.cores";

export function EtiquetasWhatsappPanel({ etiquetas, etapas, contagem }: { etiquetas: EtiquetaWhatsapp[]; etapas: { id: string; nome: string }[]; contagem: Record<string, number> }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);

  function sincronizar() {
    setAviso(null);
    startTransition(async () => {
      const r = await sincronizarEtiquetasAction();
      setAviso(r.success ? "Pedido enviado ao WhatsApp. As etiquetas chegam em alguns segundos — atualize a página." : r.error);
      if (r.success) setTimeout(() => router.refresh(), 5000);
    });
  }

  function mudarEtapa(etiquetaId: string, etapaId: string) {
    startTransition(async () => {
      const r = await definirEtapaDaEtiquetaAction(etiquetaId, etapaId || null);
      if (!r.success) setAviso(r.error);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader><CardTitle>Como funciona</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>1. A conta conectada precisa ser <strong>WhatsApp Business</strong> (etiquetas não existem no WhatsApp comum).</p>
          <p>2. Etiquetar uma conversa no celular aparece na Comunicação; etiquetar pela Comunicação aparece no celular.</p>
          <p>3. Cada etiqueta vira uma <strong>tag</strong> com o mesmo nome no card do cliente no CRM. Se você ligar a etiqueta a uma etapa, o card vai para essa etapa quando a conversa for etiquetada (ex.: &quot;Pedido finalizado&quot; → etapa &quot;Ganho&quot;).</p>
          <div className="mt-1 flex items-center gap-3">
            <Button type="button" variant="outline" onClick={sincronizar} disabled={pendente}>
              <RefreshCw className={pendente ? "h-4 w-4 animate-spin" : "h-4 w-4"} />Buscar etiquetas do WhatsApp
            </Button>
            {aviso && <span className="text-xs text-foreground">{aviso}</span>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Etiquetas ({etiquetas.length})</CardTitle></CardHeader>
        <CardContent className="flex flex-col">
          {etiquetas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma etiqueta ainda. Clique em &quot;Buscar etiquetas do WhatsApp&quot; ou crie/aplique uma etiqueta no celular.</p>}
          {etiquetas.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2.5 last:border-0">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: corEtiqueta(e.cor) }} />
                <span className="text-sm font-medium text-foreground">{e.nome}</span>
                <span className="text-xs text-muted-foreground">{contagem[e.id] ?? 0} conversa(s)</span>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Mover card no CRM para
                <select value={e.crm_etapa_id ?? ""} onChange={(ev) => mudarEtapa(e.id, ev.target.value)} disabled={pendente}
                  className="h-8 rounded-md border border-border bg-background px-2 text-sm text-foreground">
                  <option value="">Não mover (só tag)</option>
                  {etapas.map((et) => <option key={et.id} value={et.id}>{et.nome}</option>)}
                </select>
              </label>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
