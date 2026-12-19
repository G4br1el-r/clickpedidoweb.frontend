"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

type EstadoDosAvisos = {
  vistos: string[]
  marcar: (assinaturas: readonly string[]) => void
}

export const useAvisosVistos = create<EstadoDosAvisos>()(
  persist(
    (set) => ({
      vistos: [],
      marcar: (assinaturas) => set({ vistos: [...assinaturas] }),
    }),
    {
      name: "clickpedido-admin-avisos",
      version: 1,
      skipHydration: true,
      partialize: ({ vistos }) => ({ vistos }),
    },
  ),
)
