"use client"

import { ShoppingBagIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { MOVIMENTO_DO_MODAL, RAIO_DO_MODAL, VEU_DO_MODAL } from "@/components/modal"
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
import { type ItemSacola, useSacola } from "@/lib/sacola"
import { cn } from "@/lib/utils"

const SEM_ITENS: ItemSacola[] = []

export function useTrocaComSacola<Destino>(aplicar: (destino: Destino) => void) {
  const itens = useSacola((estado) => (estado.hidratada ? estado.itens : SEM_ITENS))
  const esvaziar = useSacola((estado) => estado.esvaziar)
  const [pendente, setPendente] = useState<Destino | null>(null)

  return {
    itens,
    pendente,
    pedir: (destino: Destino) => {
      if (itens.length > 0) setPendente(destino)
      else aplicar(destino)
    },
    cancelar: () => setPendente(null),
    confirmar: () => {
      if (pendente === null) return
      esvaziar()
      aplicar(pendente)
      setPendente(null)
    },
  }
}

export function ConfirmarTroca({
  aberto,
  titulo,
  descricao,
  continuar,
  aoCancelar,
  aoConfirmar,
}: {
  aberto: boolean
  titulo: string
  descricao: ReactNode
  continuar: string
  aoCancelar: () => void
  aoConfirmar: () => void
}) {
  return (
    <AlertDialog open={aberto} onOpenChange={(abrir) => !abrir && aoCancelar()}>
      <AlertDialogContent
        overlayClassName={VEU_DO_MODAL}
        className={cn(
          RAIO_DO_MODAL,
          MOVIMENTO_DO_MODAL,
          "gap-5 p-6 ring-0 data-[size=default]:sm:max-w-[400px]",
        )}
      >
        <AlertDialogHeader className="gap-2 text-left sm:text-left">
          <span
            aria-hidden="true"
            className="mb-1 flex size-11 items-center justify-center rounded-full bg-accent text-marca-texto [&_svg]:size-5"
          >
            <ShoppingBagIcon />
          </span>
          <AlertDialogTitle className="text-lg leading-snug font-semibold tracking-[-0.015em]">
            {titulo}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-relaxed">
            {descricao}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="m-0 flex-col-reverse gap-2 rounded-none border-0 bg-transparent p-0 sm:flex-col-reverse">
          <AlertDialogCancel className="h-12 w-full rounded-full text-[15px] font-medium">
            {continuar}
          </AlertDialogCancel>
          <AlertDialogAction
            className="h-12 w-full rounded-full text-[15px] font-semibold"
            onClick={aoConfirmar}
          >
            Esvaziar e trocar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
