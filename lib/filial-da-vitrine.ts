"use client"

import { useEffect, useMemo } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { useFiliaisCarregadas, useRegistroDeFiliais } from "@/lib/filiais/registro"
import { filiaisDaLoja } from "@/lib/filiais/segmentos"
import type { Filial, FilialId } from "@/lib/filiais/tipos"
import { filialEscolhida } from "@/lib/filiais/vitrine"

type Escolhas = Record<string, FilialId>

type EstadoFilial = {
  escolhas: Escolhas
  hidratada: boolean
  escolher: (lojaId: SegmentoPainelId, filialId: FilialId) => void
}

function escolhasValidas(valor: unknown): Escolhas {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return {}
  return Object.fromEntries(
    Object.entries(valor).filter((entrada): entrada is [string, string] => {
      return typeof entrada[1] === "string"
    }),
  )
}

export const useFilialDaVitrine = create<EstadoFilial>()(
  persist(
    (set) => ({
      escolhas: {},
      hidratada: false,
      escolher: (lojaId, filialId) =>
        set(({ escolhas }) => ({ escolhas: { ...escolhas, [lojaId]: filialId } })),
    }),
    {
      name: "clickpedido-filial",
      version: 1,
      skipHydration: true,
      partialize: ({ escolhas }) => ({ escolhas }),
      merge: (salvo, atual) => ({
        ...atual,
        escolhas: escolhasValidas((salvo as { escolhas?: unknown } | undefined)?.escolhas),
      }),
      onRehydrateStorage: () => () => useFilialDaVitrine.setState({ hidratada: true }),
    },
  ),
)

export function filialDaLoja(lojaId: SegmentoPainelId): Filial | null {
  return filialEscolhida(
    useRegistroDeFiliais.getState().filiais,
    lojaId,
    useFilialDaVitrine.getState().escolhas[lojaId],
  )
}

export function useFilialDaLoja(lojaId: SegmentoPainelId): Filial | null {
  const filiais = useRegistroDeFiliais((estado) => estado.filiais)
  const escolha = useFilialDaVitrine((estado) => estado.escolhas[lojaId])
  return useMemo(() => filialEscolhida(filiais, lojaId, escolha), [filiais, lojaId, escolha])
}

export function useFiliaisAtivasDaLoja(lojaId: SegmentoPainelId): Filial[] {
  const filiais = useRegistroDeFiliais((estado) => estado.filiais)
  return useMemo(
    () => filiaisDaLoja(filiais, lojaId).filter((filial) => filial.ativa),
    [filiais, lojaId],
  )
}

export function useFilialCarregada() {
  useFiliaisCarregadas()
  useEffect(() => {
    if (!useFilialDaVitrine.getState().hidratada) void useFilialDaVitrine.persist.rehydrate()
  }, [])
}
