import type { StaticImageData } from "next/image"
import { create } from "zustand"

export type Voo = {
  id: number
  imagem: StaticImageData
  rotulo: string
  de: { x: number; y: number }
  para: { x: number; y: number }
}

type EstadoVoo = {
  voos: Voo[]
  concluir: (id: number) => void
}

export const useVoos = create<EstadoVoo>()((set) => ({
  voos: [],
  concluir: (id) => set(({ voos }) => ({ voos: voos.filter((voo) => voo.id !== id) })),
}))

let proximoId = 0

function centro(elemento: Element) {
  const { left, top, width, height } = elemento.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

function alvoDaSacola() {
  const candidatos = [
    ...document.querySelectorAll('[data-alvo-sacola="principal"]'),
    ...document.querySelectorAll("[data-alvo-sacola]"),
  ]
  for (const elemento of candidatos) {
    const { width, top, bottom } = elemento.getBoundingClientRect()
    if (width > 0 && bottom > 0 && top < window.innerHeight) return centro(elemento)
  }
  return { x: window.innerWidth / 2, y: window.innerHeight - 40 }
}

export function lancarParaSacola(origem: Element, imagem: StaticImageData, rotulo: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  proximoId += 1
  const voo = { id: proximoId, imagem, rotulo, de: centro(origem), para: alvoDaSacola() }
  useVoos.setState(({ voos }) => ({ voos: [...voos, voo] }))
}
