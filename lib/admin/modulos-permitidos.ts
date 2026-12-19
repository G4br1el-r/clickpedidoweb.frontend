"use client"

import { useMemo } from "react"
import { segmentosEmEscopo } from "@/lib/filiais/segmentos"
import { useAcesso } from "./acesso"
import { modulosDaPaleta } from "./comandos"
import { useEscopoDoAdmin } from "./dados/escopo"

export function useModulosPermitidos() {
  const { escopo } = useEscopoDoAdmin()
  const { pode } = useAcesso()
  return useMemo(
    () => modulosDaPaleta(segmentosEmEscopo(escopo), (id) => pode(id, "ver")),
    [escopo, pode],
  )
}
