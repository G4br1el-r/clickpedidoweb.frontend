"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"

export type VisaoDoCatalogo = "cards" | "lista"

type EstadoDaVisao = {
  visao: VisaoDoCatalogo
  escolher: (visao: VisaoDoCatalogo) => void
}

/** Como os produtos do catálogo aparecem (cards ou lista), neste aparelho. */
export const useVisaoDoCatalogo = create<EstadoDaVisao>()(
  persist(
    (set) => ({
      visao: "cards",
      escolher: (visao) => set({ visao }),
    }),
    {
      name: "clickpedido-admin-visao-do-catalogo",
      version: 1,
      skipHydration: true,
      partialize: ({ visao }) => ({ visao }),
    },
  ),
)

export function useVisaoDoCatalogoCarregada() {
  useEffect(() => {
    if (!useVisaoDoCatalogo.persist.hasHydrated()) void useVisaoDoCatalogo.persist.rehydrate()
  }, [])
}
