"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"

type EstadoUsuario = {
  funcionarioId: string | null
  hidratado: boolean
  escolher: (funcionarioId: string | null) => void
}

export const useUsuarioAtual = create<EstadoUsuario>()(
  persist(
    (set) => ({
      funcionarioId: null,
      hidratado: false,
      escolher: (funcionarioId) => set({ funcionarioId }),
    }),
    {
      name: "clickpedido-admin-usuario",
      version: 1,
      skipHydration: true,
      partialize: ({ funcionarioId }) => ({ funcionarioId }),
      merge: (salvo, atual) => {
        const funcionarioId = (salvo as { funcionarioId?: unknown } | undefined)?.funcionarioId
        return { ...atual, funcionarioId: typeof funcionarioId === "string" ? funcionarioId : null }
      },
      onRehydrateStorage: () => () => useUsuarioAtual.setState({ hidratado: true }),
    },
  ),
)

export function useUsuarioCarregado() {
  useEffect(() => {
    if (!useUsuarioAtual.getState().hidratado) void useUsuarioAtual.persist.rehydrate()
  }, [])
}
