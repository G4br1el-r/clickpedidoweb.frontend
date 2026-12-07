"use client"

import { type RefObject, useEffect, useRef } from "react"

export const DURACAO_DO_FADE_EM_MS = 150
const OPACIDADE_INICIAL = 0.4
const CURVA_DA_CASA = "cubic-bezier(0.23, 1, 0.32, 1)"
const MOVIMENTO_REDUZIDO = "(prefers-reduced-motion: reduce)"

export function useFadeNaTroca(area: RefObject<HTMLElement | null>, chave: string) {
  const anterior = useRef(chave)

  useEffect(() => {
    if (anterior.current === chave) return
    anterior.current = chave
    if (window.matchMedia(MOVIMENTO_REDUZIDO).matches) return
    const elemento = area.current
    if (!elemento || typeof elemento.animate !== "function") return
    elemento.animate([{ opacity: OPACIDADE_INICIAL }, { opacity: 1 }], {
      duration: DURACAO_DO_FADE_EM_MS,
      easing: CURVA_DA_CASA,
    })
  }, [area, chave])
}
