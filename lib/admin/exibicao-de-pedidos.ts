"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import {
  type ModoDeRolagem,
  SEGUNDOS_DOS_PRONTOS_PADRAO,
  type VisaoDosPedidos,
} from "./regras/exibicao"

type Estado = {
  visao: VisaoDosPedidos
  modoDaTela: ModoDeRolagem
  modoDaTv: ModoDeRolagem
  segundosDosProntos: number
  passarSozinho: boolean
  escolherVisao: (visao: VisaoDosPedidos) => void
  escolherModo: (naTv: boolean, modo: ModoDeRolagem) => void
  escolherSegundosDosProntos: (segundos: number) => void
  passarSozinhoLigado: (ligado: boolean) => void
}

/** Como a Fila e a Cozinha mostram os pedidos, neste aparelho. Por enquanto só aqui; depois vai para Configurações. */
export const useExibicaoDePedidos = create<Estado>()(
  persist(
    (set) => ({
      visao: "cards",
      modoDaTela: "rolar",
      modoDaTv: "paginar",
      segundosDosProntos: SEGUNDOS_DOS_PRONTOS_PADRAO,
      passarSozinho: false,
      escolherVisao: (visao) => set({ visao }),
      escolherModo: (naTv, modo) => set(naTv ? { modoDaTv: modo } : { modoDaTela: modo }),
      escolherSegundosDosProntos: (segundosDosProntos) => set({ segundosDosProntos }),
      passarSozinhoLigado: (passarSozinho) => set({ passarSozinho }),
    }),
    {
      name: "clickpedido-admin-exibicao-de-pedidos",
      version: 1,
      skipHydration: true,
      partialize: ({ visao, modoDaTela, modoDaTv, segundosDosProntos, passarSozinho }) => ({
        visao,
        modoDaTela,
        modoDaTv,
        segundosDosProntos,
        passarSozinho,
      }),
    },
  ),
)

export function useExibicaoDePedidosCarregada() {
  useEffect(() => {
    if (!useExibicaoDePedidos.persist.hasHydrated()) void useExibicaoDePedidos.persist.rehydrate()
  }, [])
}
