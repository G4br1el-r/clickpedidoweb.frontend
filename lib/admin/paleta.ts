import { create } from "zustand"

type EstadoDaPaleta = {
  aberta: boolean
  ajudaAberta: boolean
  definirPaleta: (aberta: boolean) => void
  definirAjuda: (aberta: boolean) => void
}

export const usePaleta = create<EstadoDaPaleta>()((set) => ({
  aberta: false,
  ajudaAberta: false,
  definirPaleta: (aberta) => set({ aberta }),
  definirAjuda: (ajudaAberta) => set({ ajudaAberta }),
}))
