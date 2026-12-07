"use client"

import { useEffect } from "react"
import { type AbaId, abaDaTecla, type InfoAba } from "@/lib/admin/regras/dashboard/abas"

const ALVOS_QUE_DIGITAM = "input, textarea, select, [contenteditable=''], [contenteditable='true']"
const ALVOS_SOBREPOSTOS = "[role=dialog], [role=menu], [role=listbox], [role=alertdialog]"

export function useAtalhosDasAbas(abas: readonly InfoAba[], escolher: (aba: AbaId) => void) {
  useEffect(() => {
    const aoApertar = (evento: KeyboardEvent) => {
      if (evento.defaultPrevented || evento.ctrlKey || evento.metaKey || evento.altKey) return
      const alvo = evento.target instanceof Element ? evento.target : null
      if (alvo?.closest(ALVOS_QUE_DIGITAM) || alvo?.closest(ALVOS_SOBREPOSTOS)) return
      const aba = abaDaTecla(evento.key, abas)
      if (aba) escolher(aba)
    }
    document.addEventListener("keydown", aoApertar)
    return () => document.removeEventListener("keydown", aoApertar)
  }, [abas, escolher])
}
