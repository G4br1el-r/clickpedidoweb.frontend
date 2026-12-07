"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { vibrar } from "@/lib/haptico"
import { tituloDaAba } from "@/lib/pedido"

const ID_DO_AVISO = "etapa-do-pedido"
const PISCAR_MS = 1000
const TITULO_DA_NOVIDADE = "Novidade no pedido"

export function useAvisoDeEtapa({
  chave,
  titulo,
  loja,
  aviso,
}: {
  chave: string
  titulo: string
  loja: string
  aviso: string | null
}) {
  const anterior = useRef(chave)
  const [novidadeOculta, setNovidadeOculta] = useState(false)
  const [alternado, setAlternado] = useState(false)
  const tituloDaPagina = tituloDaAba(titulo, loja)

  useEffect(() => {
    if (anterior.current === chave) return
    anterior.current = chave
    if (!aviso) return
    toast.info(aviso, { id: ID_DO_AVISO })
    vibrar()
    if (document.visibilityState === "hidden") setNovidadeOculta(true)
  }, [chave, aviso])

  useEffect(() => {
    function aoMudarVisibilidade() {
      if (document.visibilityState === "visible") {
        setNovidadeOculta(false)
        setAlternado(false)
      }
    }
    document.addEventListener("visibilitychange", aoMudarVisibilidade)
    return () => document.removeEventListener("visibilitychange", aoMudarVisibilidade)
  }, [])

  useEffect(() => {
    if (!novidadeOculta) return
    const piscar = setInterval(() => setAlternado((atual) => !atual), PISCAR_MS)
    return () => clearInterval(piscar)
  }, [novidadeOculta])

  useEffect(() => {
    const original = document.title
    return () => {
      document.title = original
    }
  }, [])

  useEffect(() => {
    document.title =
      novidadeOculta && alternado ? tituloDaAba(TITULO_DA_NOVIDADE, loja) : tituloDaPagina
  }, [novidadeOculta, alternado, tituloDaPagina, loja])
}
