"use client"

import { useTheme } from "next-themes"
import { useCallback, useEffect, useRef } from "react"

export const DURACAO_DA_TROCA_DE_TEMA_EM_MS = 150
const CLASSE_DA_TROCA = "trocando-tema"
const SELETOR_DO_PAINEL = ".painel-admin"
const MOVIMENTO_REDUZIDO = "(prefers-reduced-motion: reduce)"

export function useTemaSuave() {
  const { setTheme } = useTheme()
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current)
    },
    [],
  )

  const trocar = useCallback(
    (tema: string) => {
      const painel = document.querySelector(SELETOR_DO_PAINEL)
      const reduzido = window.matchMedia(MOVIMENTO_REDUZIDO).matches
      if (!painel || reduzido) {
        setTheme(tema)
        return
      }
      painel.classList.add(CLASSE_DA_TROCA)
      requestAnimationFrame(() => setTheme(tema))
      if (temporizador.current) clearTimeout(temporizador.current)
      temporizador.current = setTimeout(
        () => painel.classList.remove(CLASSE_DA_TROCA),
        DURACAO_DA_TROCA_DE_TEMA_EM_MS * 2,
      )
    },
    [setTheme],
  )

  return { trocar }
}
