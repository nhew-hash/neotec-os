"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { criarInvestidorAction, registrarMovimentoInvestidorAction, vincularAparelhoAction, registrarVendaInvestidorAction, excluirVendaInvestidorAction, alterarLinkInvestidorAction } from "@/services/investidores/investidores.actions";
import { formatCurrency } from "@/utils";
import type { InvestidorResumo, Aparelho } from "@/types";

export function InvestidoresTable({ investidores }: { investidores: InvestidorResumo[] }) {
  if (investidores.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
        Nenhum investidor cadastrado ainda.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nome</TableHead>
          <TableHead>Capital investido</TableHead>
          <TableHead>Aplicado</TableHead>
          <TableHead>Livre</TableHead>
          <TableHead>Lucro</TableHead>
          <TableHead>Rentabilidade</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {investidores.map((inv) => (
          <TableRow key={inv.investidor_id}>
            <TableCell>
              <Link href={`/investidores/${inv.investidor_id}`} className="font-medium text-foreground hover:underline">
                {inv.nome}
              </Link>
            </TableCell>
            <TableCell>{formatCurrency(inv.capital_investido)}</TableCell>
            <TableCell>{formatCurrency(inv.capital_aplicado)}</TableCell>
            <TableCell>{formatCurrency(inv.capital_livre)}</TableCell>
            <TableCell className={inv.lucro >= 0 ? "text-success" : "text-danger"}>{formatCurrency(inv.lucro)}</TableCell>
            <TableCell>{inv.rentabilidade_pct}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function NovoInvestidorForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function handleSubmit(formData: FormData) {
    setErro(null);
    startTransition(async () => {
      const result = await criarInvestidorAction(formData);
      if (!result.success) return setErro(result.error);
      router.refresh();
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <Input name="nome" placeholder="Nome do investidor" required />
      <Input name="telefone" placeholder="Telefone (opcional)" />
      <Input name="observacoes" placeholder="Observações (opcional)" />
      {erro && <p className="text-xs text-danger">{erro}</p>}
      <Button type="submit" size="sm" disabled={isPending}>{isPending ? "Salvando..." : "Cadastrar investidor"}</Button>
    </form>
  );
}

export function MovimentoInvestidorForm({ investidorId }: { investidorId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function handleSubmit(formData: FormData) {
    setErro(null);
    formData.set("investidor_id", investidorId);
    startTransition(async () => {
      const result = await registrarMovimentoInvestidorAction(formData);
      if (!result.success) return setErro(result.error);
      router.refresh();
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Select name="tipo" defaultValue="aporte">
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="aporte">Aporte (entrou)</SelectItem>
            <SelectItem value="retorno">Retorno pago (lucro)</SelectItem>
            <SelectItem value="saque">Devolução de capital</SelectItem>
            <SelectItem value="reinvestimento">Lucro reinvestido</SelectItem>
          </SelectContent>
        </Select>
        <Input name="valor" type="number" step="0.01" placeholder="Valor" className="flex-1" />
      </div>
      <Input name="data" type="date" aria-label="Data do Pix (vazio = hoje)" />
      <Input name="observacao" placeholder="Observação (opcional)" />
      {erro && <p className="text-xs text-danger">{erro}</p>}
      <Button type="submit" size="sm" disabled={isPending}>{isPending ? "Salvando..." : "Registrar"}</Button>
    </form>
  );
}

export function ResumoInvestidorCards({ resumo }: { resumo: { capital_investido: number; capital_aplicado: number; capital_livre: number; lucro: number; rentabilidade_pct: number } }) {
  const itens = [
    { label: "Capital investido", value: formatCurrency(resumo.capital_investido) },
    { label: "Capital aplicado", value: formatCurrency(resumo.capital_aplicado) },
    { label: "Capital livre", value: formatCurrency(resumo.capital_livre) },
    { label: "Lucro", value: formatCurrency(resumo.lucro) },
    { label: "Rentabilidade", value: `${resumo.rentabilidade_pct}%` },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {itens.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="font-display text-lg font-semibold text-foreground">{item.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function VincularAparelhoForm({ investidorId, aparelhosDisponiveis }: { investidorId: string; aparelhosDisponiveis: Aparelho[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function handleSubmit(formData: FormData) {
    setErro(null);
    formData.set("investidor_id", investidorId);
    startTransition(async () => {
      const result = await vincularAparelhoAction(formData);
      if (!result.success) return setErro(result.error);
      router.refresh();
    });
  }

  if (aparelhosDisponiveis.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhum aparelho sem investidor disponível pra vincular agora.</p>;
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <Select name="aparelho_id">
        <SelectTrigger><SelectValue placeholder="Selecione um aparelho" /></SelectTrigger>
        <SelectContent>
          {aparelhosDisponiveis.map((a) => <SelectItem key={a.id} value={a.id}>{a.imei}</SelectItem>)}
        </SelectContent>
      </Select>
      {erro && <p className="text-xs text-danger">{erro}</p>}
      <Button type="submit" size="sm" disabled={isPending}>{isPending ? "Vinculando..." : "Vincular aparelho"}</Button>
    </form>
  );
}

export function VendaInvestidorForm({ investidorId }: { investidorId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [simulada, setSimulada] = useState(true);
  const [emEstoque, setEmEstoque] = useState(false);

  function handleSubmit(formData: FormData) {
    setErro(null);
    formData.set("investidor_id", investidorId);
    formData.set("simulada", simulada ? "true" : "false");
    formData.set("em_estoque", emEstoque ? "true" : "false");
    if (emEstoque && !formData.get("lucro_investidor")) formData.set("lucro_investidor", "0");
    startTransition(async () => {
      const result = await registrarVendaInvestidorAction(formData);
      if (!result.success) return setErro(result.error);
      router.refresh();
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <Input name="aparelho" placeholder="Aparelho (ex.: iPhone 13 128GB)" required />
      <div className="flex gap-2">
        <Input name="data" type="date" required className="flex-1" aria-label="Data da venda" />
        <Input name="lucro_investidor" type="number" step="0.01" placeholder="Lucro dele" required={!emEstoque} className="flex-1" />
      </div>
      <div className="flex gap-2">
        <Input name="valor_compra" type="number" step="0.01" placeholder="Comprado por (opcional)" className="flex-1" />
        <Input name="valor_venda" type="number" step="0.01" placeholder="Vendido por (opcional)" className="flex-1" />
      </div>
      <Input name="observacao" placeholder="Observação (opcional)" />
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={emEstoque} onChange={(e) => setEmEstoque(e.target.checked)} />
        Ainda está na loja (não vendeu)
      </label>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={simulada} onChange={(e) => setSimulada(e.target.checked)} />
        Não lembro o aparelho exato (o painel dele mostra como estimada)
      </label>
      {erro && <p className="text-xs text-danger">{erro}</p>}
      <Button type="submit" size="sm" disabled={isPending}>{isPending ? "Salvando..." : "Registrar venda"}</Button>
    </form>
  );
}

export function ExcluirVendaButton({ vendaId, investidorId }: { vendaId: string; investidorId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={isPending}
      onClick={() => {
        if (!window.confirm("Excluir esta venda?")) return;
        startTransition(async () => {
          const result = await excluirVendaInvestidorAction(vendaId, investidorId);
          if (result.success) router.refresh();
        });
      }}
    >
      {isPending ? "..." : "Excluir"}
    </Button>
  );
}

export function LinkInvestidorCard({ investidorId, token }: { investidorId: string; token: string | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const caminho = token ? `/meu-investimento/${token}` : null;

  function alterar(ligar: boolean) {
    setErro(null);
    startTransition(async () => {
      const result = await alterarLinkInvestidorAction(investidorId, ligar);
      if (!result.success) return setErro(result.error);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      {caminho ? (
        <>
          <p className="break-all rounded-md bg-secondary px-2 py-1.5 font-mono text-xs">{caminho}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={async () => { await navigator.clipboard.writeText(`${window.location.origin}${caminho}`); setCopiado(true); }}>
              {copiado ? "Copiado" : "Copiar link"}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={isPending} onClick={() => alterar(true)}>Gerar outro</Button>
            <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={() => alterar(false)}>Desligar</Button>
          </div>
          <p className="text-xs text-muted-foreground">Quem tiver o link vê o extrato dele sem senha. Gerar outro derruba o link antigo.</p>
        </>
      ) : (
        <Button type="button" size="sm" disabled={isPending} onClick={() => alterar(true)}>{isPending ? "Gerando..." : "Gerar link aberto"}</Button>
      )}
      {erro && <p className="text-xs text-danger">{erro}</p>}
    </div>
  );
}
