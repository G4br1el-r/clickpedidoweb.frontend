"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

function ehSaidaDaPagina(ancora: HTMLAnchorElement, evento: MouseEvent) {
  if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) {
    return false
  }
  if (ancora.target && ancora.target !== "_self") return false
  if (ancora.hasAttribute("download")) return false
  const destino = new URL(ancora.href, window.location.href)
  if (destino.origin !== window.location.origin) return false
  return destino.pathname !== window.location.pathname
}

export function useProtecaoDeSaida(sujo: boolean): ReactNode {
  const [pendente, setPendente] = useState<HTMLAnchorElement | null>(null)
  const liberado = useRef(false)

  useEffect(() => {
    if (!sujo) return
    const interceptar = (evento: MouseEvent) => {
      if (liberado.current) return
      const alvo = evento.target instanceof Element ? evento.target.closest("a[href]") : null
      if (!(alvo instanceof HTMLAnchorElement)) return
      if (!ehSaidaDaPagina(alvo, evento)) return
      evento.preventDefault()
      evento.stopPropagation()
      setPendente(alvo)
    }
    document.addEventListener("click", interceptar, true)
    return () => document.removeEventListener("click", interceptar, true)
  }, [sujo])

  const sair = () => {
    const ancora = pendente
    setPendente(null)
    if (!ancora) return
    liberado.current = true
    ancora.click()
    liberado.current = false
  }

  return (
    <AlertDialog open={pendente !== null} onOpenChange={(aberto) => !aberto && setPendente(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sair sem salvar?</AlertDialogTitle>
          <AlertDialogDescription>
            Você mudou campos que ainda não foram salvos. Se sair agora, essas mudanças se perdem.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continuar editando</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={sair}>
            Sair sem salvar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
