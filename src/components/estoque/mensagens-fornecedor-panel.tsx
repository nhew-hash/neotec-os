"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FonteImportacao } from "@/services/importacao-fornecedores/fontes.actions";
import { colarListaAction, reprocessarMensagemAction, type MensagemRecebida } from "@/services/importacao-fornecedores/mensagens-recebidas.actions";

const ROTULO: Record<string, { texto: string; variante: "default" | "secondary" | "danger" | "warning" | "outline" }> = {
  lista_aplicada: { texto: "Lista aplicada", variante: "default" },
  lista_travada: { texto: "Lista travada", variante: "warning" },
  tipo_desconhecido: { texto: "Lista não identificada", variante: "danger" },
  ignorada: { texto: "Não é lista", variante: "secondary" },
  sem_texto: { texto: "Sem texto", variante: "secondary" },
  ja_processada: { texto: "Repetida", variante: "secondary" },
  autor_nao_permitido: { texto: "Autor bloqueado", variante: "outline" },
  erro: { texto: "Erro", variante: "danger" },
  recebida: { texto: "Processando", variante: "outline" },
};

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function descreverResultado(r: { resultado: string; detalhe?: string }) {
  return `${ROTULO[r.resultado]?.texto ?? r.resultado}${r.detalhe ? `: ${r.detalhe}` : ""}`;
}

/** Plano B: a lista não chegou pelo WhatsApp → cola o texto aqui. Mesmo caminho da importação automática. */
export function ColarLista({ fontes }: { fontes: FonteImportacao[] }) {
  const router = useRouter();
  const ativas = fontes.filter((f) => f.ativo && f.fornecedor !== "desconhecido");
  // Realeza primeiro: é o fornecedor que o dono cola todo dia (02/01/2027).
  const padrao = ativas.find((f) => f.fornecedor === "realeza") ?? ativas[0];
  const [fonteId, setFonteId] = useState(padrao?.id ?? "");
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [linhas, setLinhas] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function enviar() {
    setMsg(null);
    setLinhas([]);
    startTransition(async () => {
      const r = await colarListaAction(fonteId, texto);
      if (!r.success) return setMsg(r.error);
      setMsg(r.data.total === 1 ? descreverResultado(r.data.resultados[0]) : `${r.data.aplicadas} de ${r.data.total} listas aplicadas.`);
      if (r.data.total > 1) setLinhas(r.data.resultados.map((x, i) => `Lista ${i + 1}: ${descreverResultado(x)}`));
      if (r.data.aplicadas === r.data.total) setTexto("");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Colar listas manualmente</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="text-muted-foreground">Se uma lista não entrou sozinha, copie no WhatsApp e cole aqui. Dá pra colar várias de uma vez: no WhatsApp, segure uma mensagem, marque as outras listas, toque em Copiar e cole tudo aqui. Cada lista entra separada, com as mesmas regras da importação automática. Também dá pra separar à mão com uma linha só com ---.</p>
        <select value={fonteId} onChange={(e) => setFonteId(e.target.value)} className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm" aria-label="Fornecedor">
          {ativas.map((f) => (
            <option key={f.id} value={f.id}>{f.fornecedor} · {f.nome_grupo ?? f.grupo_id}</option>
          ))}
        </select>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={8} placeholder="Cole aqui uma ou várias listas" className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs" />
        <Button size="sm" className="w-fit" disabled={pending || !fonteId || texto.trim().length < 10} onClick={enviar}>{pending ? "Processando..." : "Importar listas"}</Button>
        {msg && <p className="text-muted-foreground">{msg}</p>}
        {linhas.length > 0 && <ul className="text-xs text-muted-foreground">{linhas.map((l) => <li key={l}>{l}</li>)}</ul>}
      </CardContent>
    </Card>
  );
}

function LinhaMensagem({ m, nomeFonte }: { m: MensagemRecebida; nomeFonte: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const rotulo = ROTULO[m.resultado] ?? { texto: m.resultado, variante: "outline" as const };
  const podeReprocessar = !["lista_aplicada"].includes(m.resultado) && Boolean(m.conteudo?.trim());

  function reprocessar() {
    setMsg(null);
    startTransition(async () => {
      const r = await reprocessarMensagemAction(m.id);
      setMsg(r.success ? descreverResultado(r.data) : r.error);
      router.refresh();
    });
  }

  return (
    <li className="flex flex-col gap-1 border-b border-border py-2 last:border-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="tabular-nums text-muted-foreground">{quando(m.recebida_em)}</span>
        <span className="font-medium">{nomeFonte}</span>
        <Badge variant={rotulo.variante}>{rotulo.texto}</Badge>
        {m.detalhe && <span className="text-xs text-muted-foreground">{m.detalhe}</span>}
        <span className="ml-auto flex gap-1">
          {m.conteudo && <Button size="sm" variant="ghost" onClick={() => setAberto((a) => !a)}>{aberto ? "Esconder" : "Ver texto"}</Button>}
          {podeReprocessar && <Button size="sm" variant="outline" disabled={pending} onClick={reprocessar}>{pending ? "..." : "Reprocessar"}</Button>}
        </span>
      </div>
      {aberto && m.conteudo && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">{m.conteudo}</pre>}
      {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
    </li>
  );
}

/** Tudo o que chegou dos grupos de fornecedor — inclusive o que NÃO virou lista, e por quê. */
export function MensagensRecebidas({ mensagens, fontes }: { mensagens: MensagemRecebida[]; fontes: FonteImportacao[] }) {
  const nomes = new Map(fontes.map((f) => [f.id, f.nome_grupo ?? f.fornecedor]));
  return (
    <Card>
      <CardHeader><CardTitle>Mensagens recebidas dos fornecedores</CardTitle></CardHeader>
      <CardContent>
        {mensagens.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma mensagem registrada ainda. Toda mensagem dos grupos de fornecedor ativos aparece aqui, com o que aconteceu com ela.</p>
        ) : (
          <ul>{mensagens.map((m) => <LinhaMensagem key={m.id} m={m} nomeFonte={nomes.get(m.fonte_id ?? "") ?? "—"} />)}</ul>
        )}
      </CardContent>
    </Card>
  );
}
