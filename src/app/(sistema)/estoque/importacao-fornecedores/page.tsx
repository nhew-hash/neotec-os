import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { listarFontesAction, listarExecucoesRecentesAction } from "@/services/importacao-fornecedores/fontes.actions";
import {
  listarCategoriasFolhaAction,
  listarMargensCategoriaAction,
  listarRegrasLucroParaSelecaoAction,
} from "@/services/importacao-fornecedores/margem.actions";
import { ImportacaoFornecedoresPanel } from "@/components/estoque/importacao-fornecedores-panel";
import { MargemCategoriaPanel } from "@/components/estoque/margem-categoria-panel";
import { ColarLista, MensagensRecebidas } from "@/components/estoque/mensagens-fornecedor-panel";
import { listarMensagensRecebidasAction } from "@/services/importacao-fornecedores/mensagens-recebidas.actions";
import { PageHeader } from "@/components/ui/page-header";
import type { CargoUsuario } from "@/types";

// Colar várias listas de uma vez aplica uma depois da outra; cada uma pode levar alguns segundos.
export const maxDuration = 60;

export default async function ImportacaoFornecedoresPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: perfil } = await supabase
    .from("usuarios").select("cargo").eq("id", user?.id ?? "").single<{ cargo: CargoUsuario }>();

  if (!perfil || !["admin", "gerente"].includes(perfil.cargo)) redirect("/estoque");

  const [fontesResultado, execucoesResultado, categoriasResultado, margensResultado, regrasResultado, mensagensResultado] = await Promise.all([
    listarFontesAction(),
    listarExecucoesRecentesAction(100),
    listarCategoriasFolhaAction(),
    listarMargensCategoriaAction(),
    listarRegrasLucroParaSelecaoAction(),
    listarMensagensRecebidasAction(40),
  ]);
  const fontes = fontesResultado.success ? fontesResultado.data.fontes : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Importação automática de fornecedores"
        description="Cadastro automático de estoque a partir das listas do Goat e da Realeza, coladas nas comunidades do WhatsApp — mesmo número usado no CRM."
      />
      <ColarLista fontes={fontes} />
      <MensagensRecebidas mensagens={mensagensResultado.success ? mensagensResultado.data.mensagens : []} fontes={fontes} />
      <ImportacaoFornecedoresPanel
        fontesIniciais={fontes}
        execucoesIniciais={execucoesResultado.success ? execucoesResultado.data.execucoes : []}
      />
      <MargemCategoriaPanel
        categorias={categoriasResultado.success ? categoriasResultado.data.categorias : []}
        margensIniciais={margensResultado.success ? margensResultado.data.margens : []}
        regras={regrasResultado.success ? regrasResultado.data.regras : []}
      />
    </div>
  );
}
