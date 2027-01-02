"use server";

import { revalidatePath } from "next/cache";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import type { ActionResult } from "@/types";
import { CARGOS_PONTO } from "./cargos";
import { baterPonto } from "./ponto.service";
import { formatarHora, ROTULO_PONTO } from "./jornada";

/** Bate o próximo ponto do dia de quem está logado, com a hora do servidor. */
export async function baterPontoAction(): Promise<ActionResult<{ mensagem: string }>> {
  const auth = await exigirCargo(CARGOS_PONTO);
  if (!auth.permitido) return { success: false, error: auth.erro };
  try {
    const r = await baterPonto(auth.userId);
    let mensagem = `${ROTULO_PONTO[r.tipo]} às ${formatarHora(r.hora)}`;
    if (r.resultado.situacao === "atraso") mensagem += ` · ${r.resultado.minutos} min de atraso`;
    if (r.resultado.situacao === "saiu_antes") mensagem += ` · ${r.resultado.minutos} min antes do horário`;
    revalidatePath("/ponto");
    return { success: true, data: { mensagem } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Não foi possível bater o ponto." };
  }
}
