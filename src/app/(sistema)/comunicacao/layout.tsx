import { Suspense, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { listarConversas } from "@/services/whatsapp/whatsapp.service";
import { listarEtiquetasComConversas } from "@/services/whatsapp/etiquetas.service";
import { ComunicacaoShell } from "@/components/comunicacao/comunicacao-shell";
import { ConversasList } from "@/components/comunicacao/conversas-list";

/**
 * Central de Comunicação em tela cheia: lista à esquerda, conversa à direita
 * (no celular, uma de cada vez). O título vem do topo do sistema — aqui não
 * repete, para sobrar altura para as mensagens.
 */
export default async function ComunicacaoLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const [{ data: { user } }, conversas, etiquetas] = await Promise.all([
    supabase.auth.getUser(),
    listarConversas(),
    listarEtiquetasComConversas().catch(() => ({ etiquetas: [], porConversa: {} as Record<string, string[]> })),
  ]);

  return (
    <div className="-mx-4 -mt-4 mb-[calc(-6rem-env(safe-area-inset-bottom))] md:-m-8">
      <ComunicacaoShell
        lista={
          <Suspense>
            <ConversasList conversas={conversas} usuarioId={user?.id ?? ""} etiquetas={etiquetas.etiquetas} etiquetasPorConversa={etiquetas.porConversa} />
          </Suspense>
        }
      >
        {children}
      </ComunicacaoShell>
    </div>
  );
}
