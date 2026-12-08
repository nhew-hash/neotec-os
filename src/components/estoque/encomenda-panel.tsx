"use client";

import { useState, useTransition } from "react";
import { ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { criarEncomendaAction, salvarEncomendaAction, type EncomendaSeminovo } from "@/services/encomenda/encomenda.actions";

function numeroOuNull(v: string): number | null {
  const n = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(n) ? n : null;
}

function LinhaEncomenda({ e }: { e: EncomendaSeminovo }) {
  const [preco, setPreco] = useState(e.preco_base?.toString() ?? "");
  const [gb, setGb] = useState(e.armazenamento_gb?.toString() ?? "");
  const [prazo, setPrazo] = useState(e.prazo_dias.toString());
  const [ativo, setAtivo] = useState(e.ativo);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const mudou =
    numeroOuNull(preco) !== e.preco_base || numeroOuNull(gb) !== e.armazenamento_gb || Number(prazo) !== e.prazo_dias || ativo !== e.ativo;

  function salvar() {
    setMsg(null);
    startTransition(async () => {
      const r = await salvarEncomendaAction(e.id, {
        precoBase: numeroOuNull(preco),
        armazenamentoGb: numeroOuNull(gb),
        prazoDias: Number(prazo),
        ativo,
      });
      setMsg(r.success ? "Salvo ✓" : r.error);
    });
  }

  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">{e.modelo}</div>
        {e.produto_slug && (
          <a href={`/loja/produto/${e.produto_slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            ver no site <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </TableCell>
      <TableCell><Input className="w-20" inputMode="numeric" value={gb} onChange={(ev) => setGb(ev.target.value)} placeholder="GB" /></TableCell>
      <TableCell><Input className="w-28" inputMode="decimal" value={preco} onChange={(ev) => setPreco(ev.target.value)} placeholder="R$" /></TableCell>
      <TableCell><Input className="w-16" inputMode="numeric" value={prazo} onChange={(ev) => setPrazo(ev.target.value)} /></TableCell>
      <TableCell>
        {e.unidades_disponiveis > 0 ? <Badge variant="outline">{e.unidades_disponiveis} em estoque</Badge> : <Badge variant="danger">sem unidade</Badge>}
      </TableCell>
      <TableCell><Checkbox checked={ativo} onCheckedChange={(v) => setAtivo(v === true)} /></TableCell>
      <TableCell>
        <Button size="sm" variant={mudou ? "default" : "outline"} disabled={!mudou || pending} onClick={salvar}>
          {pending ? "Salvando..." : "Salvar"}
        </Button>
        {msg && <p className="mt-1 text-xs text-muted-foreground">{msg}</p>}
      </TableCell>
    </TableRow>
  );
}

function NovaEncomenda() {
  const [modelo, setModelo] = useState("");
  const [gb, setGb] = useState("");
  const [preco, setPreco] = useState("");
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function criar() {
    setMsg(null);
    startTransition(async () => {
      const r = await criarEncomendaAction({ modelo, armazenamentoGb: numeroOuNull(gb), precoBase: numeroOuNull(preco) ?? 0 });
      if (r.success) {
        setModelo(""); setGb(""); setPreco("");
        setMsg("Adicionado ✓");
      } else setMsg(r.error);
    });
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Input className="w-48" placeholder="Modelo (ex: iPhone 15 Pro)" value={modelo} onChange={(e) => setModelo(e.target.value)} />
      <Input className="w-20" placeholder="GB" inputMode="numeric" value={gb} onChange={(e) => setGb(e.target.value)} />
      <Input className="w-28" placeholder="Preço base" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} />
      <Button size="sm" disabled={pending || !modelo.trim() || !preco.trim()} onClick={criar}>{pending ? "Adicionando..." : "Adicionar"}</Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  );
}

export function EncomendaPanel({ encomendas }: { encomendas: EncomendaSeminovo[] }) {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader><CardTitle>Como funciona</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>• Sem unidade do modelo: o site mostra &quot;Sob encomenda · chega em até X dias&quot; com o preço base, e o cliente reserva pelo carrinho.</p>
          <p>• Com unidade: o site mostra as unidades e, embaixo, a opção de encomendar outra memória/cor.</p>
          <p>• Os preços iniciais vieram da mediana das listas de fornecedor + regra de lucro. Ajuste à vontade.</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modelo</TableHead>
                <TableHead>Memória</TableHead>
                <TableHead>Preço base</TableHead>
                <TableHead>Dias</TableHead>
                <TableHead>Estoque</TableHead>
                <TableHead>Ativo</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {encomendas.map((e) => <LinhaEncomenda key={e.id} e={e} />)}
            </TableBody>
          </Table>
          <div className="mt-6 border-t pt-4">
            <p className="mb-2 text-sm font-medium">Adicionar modelo ou outra memória</p>
            <NovaEncomenda />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
