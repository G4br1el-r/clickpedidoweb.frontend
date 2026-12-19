"use client"

import { useSyncExternalStore } from "react"
import { teclasDaPaleta } from "./atalhos"

type NavegadorComDicas = Navigator & { userAgentData?: { platform?: string } }

const semMudancas = () => () => {}
const doNavegador = () => {
  const navegador = navigator as NavegadorComDicas
  return teclasDaPaleta(navegador.userAgentData?.platform || navegador.platform || "")
}
const doServidor = () => teclasDaPaleta("")

export function useTeclasDaPaleta() {
  return useSyncExternalStore(semMudancas, doNavegador, doServidor)
}
