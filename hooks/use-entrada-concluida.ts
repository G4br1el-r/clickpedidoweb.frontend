"use client"

import { useEffect, useRef, useState } from "react"

const TETO_DA_ENTRADA_MS = 1000

function animacoesFinitas(raiz: Element) {
  return raiz
    .getAnimations({ subtree: true })
    .filter((animacao) => animacao.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
}

export function useEntradaConcluida<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [concluida, setConcluida] = useState(false)

  useEffect(() => {
    const alvo = ref.current
    if (!alvo) return
    const raiz = alvo.closest('[role="dialog"]') ?? alvo
    if (typeof raiz.getAnimations !== "function") {
      setConcluida(true)
      return
    }
    let cancelado = false
    const inicio = performance.now()
    const concluir = () => {
      if (!cancelado) setConcluida(true)
    }
    const conferir = (confirmacoes: number) => {
      if (cancelado) return
      if (performance.now() - inicio > TETO_DA_ENTRADA_MS) return concluir()
      const animacoes = animacoesFinitas(raiz)
      if (animacoes.length > 0) {
        void Promise.allSettled(animacoes.map((animacao) => animacao.finished)).then(() =>
          conferir(0),
        )
        return
      }
      if (confirmacoes >= 1) return concluir()
      requestAnimationFrame(() => conferir(confirmacoes + 1))
    }
    conferir(0)
    return () => {
      cancelado = true
    }
  }, [])

  return { ref, concluida }
}
