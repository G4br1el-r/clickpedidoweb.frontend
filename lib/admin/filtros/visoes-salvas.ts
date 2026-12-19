"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { normalizar } from "../regras/filtro-pedidos"
import type { ValoresDosFiltros, VisaoDeFiltros } from "./estado"

type EstadoDasVisoes = {
  porTela: Record<string, VisaoDeFiltros[]>
  salvar: (tela: string, nome: string, valores: ValoresDosFiltros) => void
  excluir: (tela: string, id: string) => void
}

const soPreenchidos = (valores: ValoresDosFiltros): ValoresDosFiltros =>
  Object.fromEntries(Object.entries(valores).filter(([, lista]) => lista.length > 0))

export const useVisoesSalvas = create<EstadoDasVisoes>()(
  persist(
    (set) => ({
      porTela: {},
      salvar: (tela, nome, valores) => {
        const limpo = nome.trim()
        if (!limpo) return
        const visao = { id: normalizar(limpo), nome: limpo, valores: soPreenchidos(valores) }
        set(({ porTela }) => {
          const atuais = porTela[tela] ?? []
          const existe = atuais.some((outra) => outra.id === visao.id)
          return {
            porTela: {
              ...porTela,
              [tela]: existe
                ? atuais.map((outra) => (outra.id === visao.id ? visao : outra))
                : [...atuais, visao],
            },
          }
        })
      },
      excluir: (tela, id) =>
        set(({ porTela }) => ({
          porTela: { ...porTela, [tela]: (porTela[tela] ?? []).filter((visao) => visao.id !== id) },
        })),
    }),
    {
      name: "clickpedido-admin-visoes-salvas",
      version: 1,
      skipHydration: true,
      partialize: ({ porTela }) => ({ porTela }),
    },
  ),
)

export function useVisoesSalvasCarregadas() {
  useEffect(() => {
    void useVisoesSalvas.persist.rehydrate()
  }, [])
}
