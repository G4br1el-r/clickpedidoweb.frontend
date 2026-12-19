"use client"

import { type RefObject, useEffect, useEffectEvent, useRef } from "react"
import { ehCampoDeTexto, ehSobreposto } from "@/lib/admin/atalhos"
import { type AcaoDaLista, acaoDaTecla } from "@/lib/admin/regras/teclado-da-lista"

const TECLA_DE_IR = "g"

export function useTecladoDaLista(
  corpo: RefObject<HTMLElement | null>,
  aoAgir: (acao: AcaoDaLista, alvo: HTMLElement | null) => boolean,
) {
  const gApertadoEm = useRef<number | null>(null)
  const agir = useEffectEvent(aoAgir)

  useEffect(() => {
    const aoApertar = (evento: KeyboardEvent) => {
      if (evento.defaultPrevented || evento.ctrlKey || evento.metaKey || evento.altKey) return
      if (ehCampoDeTexto(evento.target) || ehSobreposto(evento.target)) return
      const agora = Date.now()
      const acao = acaoDaTecla({ tecla: evento.key, agora, gApertadoEm: gApertadoEm.current })
      gApertadoEm.current = evento.key.toLowerCase() === TECLA_DE_IR ? agora : null
      if (!acao || !corpo.current) return
      const alvo = evento.target instanceof HTMLElement ? evento.target : null
      if (agir(acao, alvo)) evento.preventDefault()
    }
    document.addEventListener("keydown", aoApertar)
    return () => document.removeEventListener("keydown", aoApertar)
  }, [corpo])
}
