"use client"

import { useEffect } from "react"
import { create } from "zustand"

export const useRodapeReservado = create<{ reservas: number }>()(() => ({ reservas: 0 }))

export function useReservarRodape(ativa: boolean) {
  useEffect(() => {
    if (!ativa) return
    useRodapeReservado.setState((estado) => ({ reservas: estado.reservas + 1 }))
    return () => useRodapeReservado.setState((estado) => ({ reservas: estado.reservas - 1 }))
  }, [ativa])
}
