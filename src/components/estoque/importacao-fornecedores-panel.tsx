"use client";

import { useState, useTransition } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { atualizarFonteAction, recalcularPrecosListasAction, obterDetalheExecucaoAction, type DetalheExecucao, type ExecucaoImportacao, type FonteImportacao } from "@/services/importacao-fornecedores/fontes.actions";

const NOMES_TIPO_LISTA: Record<string, string> = {
  goat_completa: "Lista completa",
  apple_lacrados: "Apple lacrados",
  apple_mac_ipad_airpods: "Apple Mac/iPad/AirPods",
  desconhecido: "Não identificada (nada cadastrado)",
  apple_seminovos: "Apple seminovos",
  android: "Android/tablets",
  perfumes: "Perfumes",
  audio_extras: "JBL/extras",
};

const FORNECEDORES_CONHECIDOS = ["goat", "realeza"];

function LinhaFonte({ fonte }: { fonte: FonteImportacao }) {
  const conhecidoInicial = fonte.fornecedor === "desconhecido" || FORNECEDORES_CONHECIDOS.includes(fonte.fornecedor);
  const [fornecedor, setFornecedor] = useState(conhecidoInicial ? fonte.fornecedor : "outro");
  const [nomeOutro, setNomeOutro] = useState(conhecidoInicial ? "" : fonte.fornecedor);
  const [formato, setFormato] = useState(fonte.formato_lista ?? "");
  const [estoque, setEstoque] = useState(fonte.estoque_padrao ?? "");
  const [ativo, setAtivo] = useState(fonte.ativo);
  const [pending, startTransition] = useTransition();
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const ehRascunho = fonte.fornecedor === "desconhecido";
  const ehOutro = fornecedor === "outro";
  const fornecedorFinal = ehOutro ? nomeOutro.trim().toLowerCase().replace(/\s+/g, "_") : fornecedor;
  const formatoFinal = ehOutro ? formato : "";
  const mudou =
    fornecedorFinal !== fonte.fornecedor ||
    ativo !== fonte.ativo ||
    (formatoFinal || null) !== (fonte.formato_lista ?? null) ||
    (estoque.trim().toUpperCase() || null) !== (fonte.estoque_padrao ?? null);
  const incompleto = ehOutro && (!fornecedorFinal || !formato);

  function salvar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await atualizarFonteAction(fonte.id, {
        fornecedor: fornecedorFinal,
        ativo,
        formatoLista: formatoFinal || null,
        estoquePadrao: estoque.trim().toUpperCase() || null,
      });
      if (resultado.success) {
        setSalvo(true);
        setTimeout(() => setSalvo(false), 2000);
      } else setErro(resultado.error);
    });
  }

  return (
    <TableRow className={ehRascunho ? "bg-amber-50 dark:bg-amber-950/20" : undefined}>
      <TableCell>
        <div className="font-medium">{fonte.nome_grupo ?? "(sem nome)"}</div>
        <div className="text-xs text-muted-foreground">{fonte.grupo_id ?? "encaminhada direto pro bot"}</div>
        {ehRascunho && <Badge variant="outline" className="mt-1">Novo grupo visto — ainda não configurado</Badge>}
      </TableCell>
      <TableCell>
        <div className="space-y-2">
          <Select value={fornecedor} onValueChange={setFornecedor}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="desconhecido">— escolher —</SelectItem>
              <SelectItem value="goat">Goat</SelectItem>
              <SelectItem value="realeza">Realeza</SelectItem>
              <SelectItem value="outro">Outro fornecedor…</SelectItem>
            </SelectContent>
          </Select>
          {ehOutro && (
            <>
              <Input className="w-40" placeholder="Nome do fornecedor" value={nomeOutro} onChange={(e) => setNomeOutro(e.target.value)} />
              <Select value={formato} onValueChange={setFormato}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Lista parecida com…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="goat">Lista no estilo Goat</SelectItem>
                  <SelectItem value="realeza">Lista no estilo Realeza</SelectItem>
                </SelectContent>
              </Select>
            </>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Input
          className="w-28 uppercase"
          placeholder="ex: UDI"
          value={estoque}
          onChange={(e) => setEstoque(e.target.value)}
          title="Onde ficam os aparelhos desta lista quando ela não diz (ex: UDI). Se a lista disser a cidade, vale a da lista."
        />
      </TableCell>
      <TableCell>
        <Checkbox checked={ativo} onCheckedChange={(v) => setAtivo(v === true)} disabled={fornecedor === "desconhecido"} />
      </TableCell>
      <TableCell>
        <Button size="sm" variant={mudou ? "default" : "outline"} disabled={!mudou || pending || incompleto} onClick={salvar}>
          {salvo ? "Salvo ✓" : pending ? "Salvando..." : "Salvar"}
        </Button>
        {erro && <p className="mt-1 text-xs text-danger">{erro}</p>}
      </TableCell>
    </TableRow>
  );
}

function LinhaExecucao({ execucao }: { execucao: ExecucaoImportacao }) {
  const [aberto, setAberto] = useState(false);
  const [detalhe, setDetalhe] = useState<DetalheExecucao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function alternar() {
    if (aberto) return setAberto(false);
    setAberto(true);
    if (detalhe) return;
    startTransition(async () => {
      const r = await obterDetalheExecucaoAction(execucao.id);
      if (r.success) setDetalhe(r.data);
      else setErro(r.error);
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(detalhe?.mensagem_bruta ?? "");
    } catch {
      setErro("Não deu pra copiar automaticamente — selecione o texto e copie.");
    }
  }

  return (
    <>
      <TableRow>
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
          {new Date(execucao.created_at).toLocaleString("pt-BR")}
        </TableCell>
        <TableCell className="font-medium capitalize">{execucao.fornecedor}</TableCell>
        <TableCell>{NOMES_TIPO_LISTA[execucao.tipo_lista] ?? execucao.tipo_lista}</TableCell>
        <TableCell>
          {execucao.travada_por_seguranca ? (
            <Badge variant="danger">Travada</Badge>
          ) : execucao.aplicado ? (
            <Badge>Aplicada</Badge>
          ) : (
            <Badge variant="outline">Ignorada</Badge>
          )}
        </TableCell>
        <TableCell className="max-w-md whitespace-pre-wrap text-sm">
          {execucao.motivo_trava ?? execucao.resumo_whatsapp}
          <div className="mt-2">
            <Button size="sm" variant="outline" onClick={alternar}>{aberto ? "Esconder lista original" : "Ver lista original"}</Button>
          </div>
        </TableCell>
      </TableRow>
      {aberto && (
        <TableRow>
          <TableCell colSpan={5} className="bg-muted/30">
            {pending && <p className="text-sm text-muted-foreground">Carregando...</p>}
            {erro && <p className="text-sm text-danger">{erro}</p>}
            {detalhe && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <p className="text-sm font-medium">Mensagem original</p>
                  <Button size="sm" variant="outline" onClick={copiar}>Copiar</Button>
                </div>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-3 text-xs">{detalhe.mensagem_bruta ?? "(não gravada)"}</pre>
                <p className="text-sm font-medium">Itens descartados</p>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-3 text-xs">{JSON.stringify(detalhe.itens_descartados ?? [], null, 2)}</pre>
              </div>
            )}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function RecalcularPrecos() {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  function rodar() {
    setMsg(null);
    startTransition(async () => {
      const r = await recalcularPrecosListasAction();
      if (!r.success) return setMsg(r.error);
      const d = r.data;
      setMsg(
        `${d.itens} item(ns) com preço recalculado.` +
          (d.listasVencidas.length ? ` Listas vencidas: ${d.listasVencidas.map((l) => l.replace("|", " · ")).join(", ")}.` : "") +
          ` Retirados da venda: ${d.aparelhosRetirados} aparelho(s), ${d.ofertasDesligadas} oferta(s) de lacrado, ${d.produtosOcultos} produto(s).`
      );
    });
  }
  return (
    <Card>
      <CardHeader><CardTitle>Preços e listas velhas</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="text-muted-foreground">
          Aplica a regra de lucro atual em tudo que está nas listas e tira da venda o que é de lista sem atualização há mais de 3 dias.
          Isso também roda sozinho todo dia, e cada lista nova já usa a regra atual.
        </p>
        <Button size="sm" className="w-fit" disabled={pending} onClick={rodar}>{pending ? "Recalculando..." : "Recalcular agora"}</Button>
        {msg && <p className="text-muted-foreground">{msg}</p>}
      </CardContent>
    </Card>
  );
}

export function ImportacaoFornecedoresPanel({
  fontesIniciais,
  execucoesIniciais,
}: {
  fontesIniciais: FonteImportacao[];
  execucoesIniciais: ExecucaoImportacao[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <RecalcularPrecos />
      <Card>
        <CardHeader>
          <CardTitle>Fontes (grupos do WhatsApp)</CardTitle>
        </CardHeader>
        <CardContent>
          {fontesIniciais.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum grupo visto ainda. Adicione o número do bot na comunidade do fornecedor no WhatsApp — assim que a
              primeira mensagem chegar, o grupo aparece aqui pra você só escolher o fornecedor e ativar.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Grupo</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Estoque padrão</TableHead>
                  <TableHead>Ativo</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {fontesIniciais.map((fonte) => (
                  <LinhaFonte key={fonte.id} fonte={fonte} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimas listas recebidas</CardTitle>
        </CardHeader>
        <CardContent>
          {execucoesIniciais.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma lista recebida ainda. Assim que um fornecedor postar uma lista na comunidade configurada acima,
              o resultado (aplicado, travado, ou ignorado e por quê) aparece aqui — é o jeito mais rápido de confirmar
              que a importação automática está funcionando.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Lista</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Resumo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {execucoesIniciais.map((execucao) => (
                  <LinhaExecucao key={execucao.id} execucao={execucao} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
