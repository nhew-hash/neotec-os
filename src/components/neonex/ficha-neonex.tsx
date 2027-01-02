"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  ETAPAS_NEONEX,
  FAIXAS_ORCAMENTO,
  ORIGENS_NEONEX,
  ROTEIRO_CALL,
  TAMANHOS_EMPRESA,
  campoLocalParaIso,
  isoParaCampoLocal,
  type ClienteNeonex,
} from "@/config/neonex";
import { criarClienteNeonexAction, salvarClienteNeonexAction } from "@/services/neonex/neonex.actions";

type Valores = Record<string, string>;

const CAMPOS_DATA_HORA = ["data_call", "data_call_nhew", "data_visita"] as const;

function valoresIniciais(c: ClienteNeonex | null): Valores {
  const v: Valores = {
    nome: c?.nome ?? "",
    empresa: c?.empresa ?? "",
    telefone: c?.telefone ?? "",
    email: c?.email ?? "",
    cidade: c?.cidade ?? "",
    origem: c?.origem ?? "",
    ramo: c?.ramo ?? "",
    tamanho_empresa: c?.tamanho_empresa ?? "",
    maior_dor: c?.maior_dor ?? "",
    como_faz_hoje: c?.como_faz_hoje ?? "",
    solucao_desejada: c?.solucao_desejada ?? "",
    faixa_orcamento: c?.faixa_orcamento ?? "",
    anotacoes: c?.anotacoes ?? "",
    etapa: c?.etapa ?? "novo",
    data_entrega: c?.data_entrega ?? "",
    motivo_perda: c?.motivo_perda ?? "",
  };
  for (const campo of CAMPOS_DATA_HORA) v[campo] = isoParaCampoLocal(c?.[campo] ?? null);
  return v;
}

const SELECT = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm";

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
        {subtitulo && <p className="text-xs text-muted-foreground">{subtitulo}</p>}
      </div>
      {children}
    </section>
  );
}

function Pergunta({ n, texto, children }: { n: number; texto: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-medium text-foreground">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">{n}</span>
        {texto}
      </p>
      {children}
    </div>
  );
}

export function FichaNeonex({ cliente }: { cliente: ClienteNeonex | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [v, setV] = useState<Valores>(() => valoresIniciais(cliente));
  const [erro, setErro] = useState<string | null>(null);
  const [salvoEm, setSalvoEm] = useState<string | null>(null);

  const set = (campo: string) => (e: { target: { value: string } }) => setV((atual) => ({ ...atual, [campo]: e.target.value }));

  function salvar() {
    setErro(null);
    setSalvoEm(null);
    if (!v.nome.trim()) {
      setErro("Informe o nome do cliente.");
      return;
    }
    const dados: Record<string, unknown> = { ...v };
    for (const campo of CAMPOS_DATA_HORA) dados[campo] = campoLocalParaIso(v[campo]);
    startTransition(async () => {
      if (cliente) {
        const r = await salvarClienteNeonexAction(cliente.id, dados);
        if (!r.success) return setErro(r.error);
        setSalvoEm(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
        router.refresh();
      } else {
        const r = await criarClienteNeonexAction(dados);
        if (!r.success) return setErro(r.error);
        router.push(`/neonex/${r.data.id}`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Bloco titulo="Contato">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nome">Nome *</Label>
            <Input id="nome" value={v.nome} onChange={set("nome")} placeholder="Quem fala pela empresa" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="empresa">Empresa</Label>
            <Input id="empresa" value={v.empresa} onChange={set("empresa")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="telefone">WhatsApp / telefone</Label>
            <Input id="telefone" value={v.telefone} onChange={set("telefone")} inputMode="tel" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" value={v.email} onChange={set("email")} type="email" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cidade">Cidade</Label>
            <Input id="cidade" value={v.cidade} onChange={set("cidade")} placeholder="Uberlândia" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="origem">Como chegou</Label>
            <select id="origem" value={v.origem} onChange={set("origem")} className={SELECT}>
              <option value="">—</option>
              {ORIGENS_NEONEX.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
        </div>
      </Bloco>

      <Bloco titulo="Roteiro da call" subtitulo="Pergunte nesta ordem e anote enquanto o cliente fala.">
        <Pergunta n={1} texto={ROTEIRO_CALL.ramo}>
          <Input value={v.ramo} onChange={set("ramo")} placeholder="Ex.: restaurante, clínica, loja de roupas" />
        </Pergunta>
        <Pergunta n={2} texto={ROTEIRO_CALL.tamanho_empresa}>
          <select value={v.tamanho_empresa} onChange={set("tamanho_empresa")} className={SELECT}>
            <option value="">—</option>
            {TAMANHOS_EMPRESA.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Pergunta>
        <Pergunta n={3} texto={ROTEIRO_CALL.maior_dor}>
          <Textarea value={v.maior_dor} onChange={set("maior_dor")} rows={3} />
        </Pergunta>
        <Pergunta n={4} texto={ROTEIRO_CALL.como_faz_hoje}>
          <Textarea value={v.como_faz_hoje} onChange={set("como_faz_hoje")} rows={2} />
        </Pergunta>
        <Pergunta n={5} texto={ROTEIRO_CALL.solucao_desejada}>
          <Textarea value={v.solucao_desejada} onChange={set("solucao_desejada")} rows={3} />
        </Pergunta>
        <Pergunta n={6} texto={ROTEIRO_CALL.faixa_orcamento}>
          <div className="flex flex-wrap gap-2">
            {FAIXAS_ORCAMENTO.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setV((a) => ({ ...a, faixa_orcamento: a.faixa_orcamento === f.id ? "" : f.id }))}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${v.faixa_orcamento === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:bg-secondary"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </Pergunta>
        <Pergunta n={7} texto={ROTEIRO_CALL.data_call_nhew}>
          <Input type="datetime-local" value={v.data_call_nhew} onChange={set("data_call_nhew")} className="max-w-xs" />
        </Pergunta>
      </Bloco>

      <Bloco titulo="Agenda e etapa" subtitulo="Horários de Brasília.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="etapa">Etapa</Label>
            <select id="etapa" value={v.etapa} onChange={set("etapa")} className={SELECT}>
              {ETAPAS_NEONEX.map((e) => (
                <option key={e.id} value={e.id}>{e.label}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="data_call">1ª call (equipe)</Label>
            <Input id="data_call" type="datetime-local" value={v.data_call} onChange={set("data_call")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="data_visita">Visita de integração</Label>
            <Input id="data_visita" type="datetime-local" value={v.data_visita} onChange={set("data_visita")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="data_entrega">Entrega prevista</Label>
            <Input id="data_entrega" type="date" value={v.data_entrega} onChange={set("data_entrega")} />
          </div>
          {v.etapa === "perdido" && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="motivo_perda">Por que perdeu?</Label>
              <Input id="motivo_perda" value={v.motivo_perda} onChange={set("motivo_perda")} placeholder="Ex.: achou caro, sem tempo agora, fechou com outro" />
            </div>
          )}
        </div>
      </Bloco>

      <Bloco titulo="Anotações">
        <Textarea value={v.anotacoes} onChange={set("anotacoes")} rows={4} placeholder="Tudo o que ajudar o Nhew na próxima conversa" />
      </Bloco>

      <div className="sticky bottom-20 flex items-center gap-3 md:bottom-4">
        <Button onClick={salvar} disabled={isPending}>
          {isPending ? "Salvando…" : cliente ? "Salvar ficha" : "Cadastrar cliente"}
        </Button>
        {erro && <p className="text-sm text-red-600">{erro}</p>}
        {salvoEm && !erro && <p className="text-sm text-emerald-600">Salvo às {salvoEm}</p>}
      </div>
    </div>
  );
}
