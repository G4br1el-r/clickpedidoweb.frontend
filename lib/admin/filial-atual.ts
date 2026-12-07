"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { ESCOLHA_TODAS, type EscolhaDeFilial } from "@/lib/filiais/escopo"

type EstadoFilial = {
  escolha: EscolhaDeFilial
  hidratado: boolean
  escolher: (escolha: EscolhaDeFilial) => void
}

export const useFilialAtual = create<EstadoFilial>()(
  persist(
    (set) => ({
      escolha: ESCOLHA_TODAS,
      hidratado: false,
      escolher: (escolha) => set({ escolha }),
    }),
    {
      name: "clickpedido-admin-filial",
      version: 1,
      skipHydration: true,
      partialize: ({ escolha }) => ({ escolha }),
      merge: (salvo, atual) => {
        const escolha = (salvo as { escolha?: unknown } | undefined)?.escolha
        return { ...atual, escolha: typeof escolha === "string" ? escolha : ESCOLHA_TODAS }
      },
      onRehydrateStorage: () => () => useFilialAtual.setState({ hidratado: true }),
    },
  ),
)

export function useFilialCarregada() {
  useEffect(() => {
    if (!useFilialAtual.getState().hidratado) void useFilialAtual.persist.rehydrate()
  }, [])
}
