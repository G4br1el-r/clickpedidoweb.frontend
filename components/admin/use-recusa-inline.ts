"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export const RECUSA_INLINE_EM_MS = 6000

export function useRecusaInline() {
  const [mensagem, setMensagem] = useState<string | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const limpar = useCallback(() => {
    clearTimeout(temporizador.current)
    setMensagem(null)
  }, [])

  const mostrar = useCallback((texto: string) => {
    clearTimeout(temporizador.current)
    setMensagem(texto)
    temporizador.current = setTimeout(() => setMensagem(null), RECUSA_INLINE_EM_MS)
  }, [])

  useEffect(() => () => clearTimeout(temporizador.current), [])

  return { mensagem, mostrar, limpar }
}
