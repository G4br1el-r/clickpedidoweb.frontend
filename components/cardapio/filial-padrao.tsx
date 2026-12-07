"use client"

import { useEffect } from "react"
import { useFiliaisAtivasDaLoja, useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useFilial, useSegmentoDaLoja } from "@/lib/loja-atual"
import { useVitrineLida } from "@/lib/vitrine-lida"

const UMA_FILIAL = 1

export function FilialPadrao() {
  const lojaId = useSegmentoDaLoja()
  const atual = useFilial()
  const filiais = useFiliaisAtivasDaLoja(lojaId)
  const escolher = useFilialDaVitrine((estado) => estado.escolher)
  const lida = useVitrineLida()

  useEffect(() => {
    if (lida && atual === null && filiais.length > UMA_FILIAL) escolher(lojaId, filiais[0].id)
  }, [lida, atual, filiais, escolher, lojaId])

  return null
}
