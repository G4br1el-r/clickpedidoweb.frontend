"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

const TENTATIVAS_DE_ACHAR_O_TITULO = 30

export function FocoNoTitulo() {
  const caminho = usePathname()
  const anterior = useRef(caminho)

  useEffect(() => {
    if (anterior.current === caminho) return
    anterior.current = caminho
    let tentativas = 0
    let quadro = 0
    const procurar = () => {
      const titulo = document.querySelector<HTMLElement>("main h1")
      if (titulo) {
        titulo.setAttribute("tabindex", "-1")
        titulo.focus({ preventScroll: true })
        return
      }
      tentativas += 1
      if (tentativas < TENTATIVAS_DE_ACHAR_O_TITULO) quadro = requestAnimationFrame(procurar)
    }
    quadro = requestAnimationFrame(procurar)
    return () => cancelAnimationFrame(quadro)
  }, [caminho])

  return null
}
