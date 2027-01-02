"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ModeloPlano } from "@/config/boleto";

/** Tabela do plano mensal (do Crediário) pros componentes do navegador. */
const Contexto = createContext<ModeloPlano[]>([]);

export function PlanoMensalProvider({ tabela, children }: { tabela: ModeloPlano[]; children: ReactNode }) {
  return <Contexto.Provider value={tabela}>{children}</Contexto.Provider>;
}

export const useTabelaPlano = () => useContext(Contexto);
