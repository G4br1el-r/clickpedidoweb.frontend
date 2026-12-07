"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { ehSegmentoPainel } from "@/lib/admin/segmentos-painel"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { motivoDeNaoDesativar } from "./ativacao"
import { filiaisDaLoja } from "./segmentos"
import type { Filial } from "./tipos"

const MODOS = ["variacao", "proprio"]

type EstadoRegistro = {
  filiais: Filial[]
  hidratado: boolean
  usar: (filiais: Filial[]) => void
  salvar: (filial: Filial) => void
  alternar: (id: Filial["id"]) => boolean
}

function ehFilial(valor: unknown): valor is Filial {
  if (typeof valor !== "object" || valor === null) return false
  const filial = valor as Record<string, unknown>
  return (
    typeof filial.id === "string" &&
    typeof filial.nome === "string" &&
    typeof filial.ativa === "boolean" &&
    typeof filial.ordem === "number" &&
    typeof filial.endereco === "string" &&
    typeof filial.telefone === "string" &&
    typeof filial.modo === "string" &&
    MODOS.includes(filial.modo) &&
    ehSegmentoPainel(filial.lojaId) &&
    ehSegmentoPainel(filial.segmento) &&
    Array.isArray(filial.produtosOcultos)
  )
}

export const useRegistroDeFiliais = create<EstadoRegistro>()(
  persist(
    (set, get) => ({
      filiais: FILIAIS_DEMO,
      hidratado: false,
      usar: (filiais) => set({ filiais }),
      salvar: (filial) =>
        set(({ filiais }) => ({
          filiais: filiais.some((item) => item.id === filial.id)
            ? filiais.map((item) => (item.id === filial.id ? filial : item))
            : [...filiais, filial],
        })),
      alternar: (id) => {
        const { filiais } = get()
        const alvo = filiais.find((filial) => filial.id === id)
        if (!alvo) return false
        if (motivoDeNaoDesativar(filiais, id)) return false
        set({
          filiais: filiais.map((filial) =>
            filial.id === id ? { ...filial, ativa: !filial.ativa } : filial,
          ),
        })
        return true
      },
    }),
    {
      name: "clickpedido-admin-filiais",
      version: 1,
      skipHydration: true,
      partialize: ({ filiais }) => ({ filiais }),
      merge: (salvo, atual) => {
        const filiais = (salvo as { filiais?: unknown } | undefined)?.filiais
        if (filiais === undefined) return atual
        const validas = Array.isArray(filiais) && filiais.length > 0 && filiais.every(ehFilial)
        return { ...atual, filiais: validas ? filiais : FILIAIS_DEMO }
      },
      onRehydrateStorage: () => () => useRegistroDeFiliais.setState({ hidratado: true }),
    },
  ),
)

export function filiaisDaLojaAtual(lojaId: SegmentoPainelId): Filial[] {
  return filiaisDaLoja(useRegistroDeFiliais.getState().filiais, lojaId)
}

export function useFiliaisCarregadas() {
  useEffect(() => {
    if (!useRegistroDeFiliais.getState().hidratado) void useRegistroDeFiliais.persist.rehydrate()
  }, [])
}
