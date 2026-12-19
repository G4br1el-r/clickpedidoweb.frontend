"use client"

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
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
    <DialogoSemSalvar
      aberto={pendente !== null}
      aoDesistir={() => setPendente(null)}
      aoConfirmar={sair}
      titulo="Sair sem salvar?"
      texto="Você mudou campos que ainda não foram salvos. Se sair agora, essas mudanças se perdem."
      confirmar="Sair sem salvar"
    />
  )
}

export function useFecharComConfirmacao(fechar: () => void) {
  const sujo = useRef(false)
  const [perguntando, setPerguntando] = useState(false)

  const marcarSujo = useCallback((valor: boolean) => {
    sujo.current = valor
  }, [])

  const tentarFechar = () => {
    if (sujo.current) {
      setPerguntando(true)
      return
    }
    fechar()
  }

  const descartar = () => {
    setPerguntando(false)
    sujo.current = false
    fechar()
  }

  const confirmacao = (
    <DialogoSemSalvar
      aberto={perguntando}
      aoDesistir={() => setPerguntando(false)}
      aoConfirmar={descartar}
      titulo="Descartar as mudanças?"
      texto="Você mudou campos que ainda não foram salvos. Se fechar agora, essas mudanças se perdem."
      confirmar="Descartar"
    />
  )

  return { tentarFechar, marcarSujo, confirmacao }
}

export type ProtecaoDoFormulario = {
  aoCancelar: () => void
  aoMudarSujo: (sujo: boolean) => void
}

export function useAvisarSujo(sujo: boolean, aoMudarSujo: (sujo: boolean) => void) {
  useEffect(() => {
    aoMudarSujo(sujo)
    return () => aoMudarSujo(false)
  }, [sujo, aoMudarSujo])
}

function DialogoSemSalvar({
  aberto,
  aoDesistir,
  aoConfirmar,
  titulo,
  texto,
  confirmar,
}: {
  aberto: boolean
  aoDesistir: () => void
  aoConfirmar: () => void
  titulo: string
  texto: string
  confirmar: string
}) {
  return (
    <AlertDialog open={aberto} onOpenChange={(abrir) => !abrir && aoDesistir()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{texto}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continuar editando</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={aoConfirmar}>
            {confirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
