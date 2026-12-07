"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Meta } from "./regras/dashboard/metas"

type EstadoMetas = {
  metas: Partial<Record<string, Meta>>
  definir: (chave: string, meta: Meta) => void
  apagar: (chave: string) => void
}

/** Meta do mês de cada segmento. Fica salva neste navegador. */
export const useMetas = create<EstadoMetas>()(
  persist(
    (set) => ({
      metas: {},
      definir: (chave, meta) => set(({ metas }) => ({ metas: { ...metas, [chave]: meta } })),
      apagar: (chave) =>
        set(({ metas }) => {
          const { [chave]: _apagada, ...outras } = metas
          return { metas: outras }
        }),
    }),
    {
      name: "clickpedido-admin-metas",
      version: 1,
      partialize: ({ metas }) => ({ metas }),
    },
  ),
)
