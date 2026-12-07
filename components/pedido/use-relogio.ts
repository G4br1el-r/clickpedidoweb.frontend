"use client"

import { useEffect, useState } from "react"

const UM_SEGUNDO_MS = 1000

export function useRelogio(acordarEm?: number | null) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    let relogio: ReturnType<typeof setInterval> | null = null

    function parar() {
      if (relogio) clearInterval(relogio)
      relogio = null
    }

    function iniciar() {
      parar()
      setAgora(Date.now())
      relogio = setInterval(() => setAgora(Date.now()), UM_SEGUNDO_MS)
    }

    let despertador: ReturnType<typeof setTimeout> | null = null

    function cancelarDespertador() {
      if (despertador) clearTimeout(despertador)
      despertador = null
    }

    function aoMudarVisibilidade() {
      cancelarDespertador()
      if (document.visibilityState === "hidden") {
        parar()
        if (acordarEm) {
          despertador = setTimeout(() => setAgora(Date.now()), Math.max(0, acordarEm - Date.now()))
        }
      } else iniciar()
    }

    if (document.visibilityState !== "hidden") iniciar()
    else aoMudarVisibilidade()
    document.addEventListener("visibilitychange", aoMudarVisibilidade)
    return () => {
      parar()
      cancelarDespertador()
      document.removeEventListener("visibilitychange", aoMudarVisibilidade)
    }
  }, [acordarEm])

  return agora
}
