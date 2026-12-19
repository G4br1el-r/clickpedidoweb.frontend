"use client"

import { type ComponentProps, createContext, type ReactNode, useContext } from "react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const ATRASO_DA_DICA_MS = 300
const DicasProvidas = createContext(false)

/** Provedor das dicas do app: quem usa `Dica` fora dele ganha um provedor próprio, sem quebrar. */
export function ProvedorDeDicas({ children }: { children: ReactNode }) {
  return (
    <DicasProvidas.Provider value>
      <TooltipProvider delayDuration={ATRASO_DA_DICA_MS}>{children}</TooltipProvider>
    </DicasProvidas.Provider>
  )
}

type DicaProps = {
  /** Texto curto que diz o que o botão faz. */
  texto: string
  lado?: ComponentProps<typeof TooltipContent>["side"]
  /** Mantém a dica fechada, por exemplo enquanto o painel que o botão abre está aberto. */
  desligada?: boolean
  children: ReactNode
}

/**
 * Tooltip do shadcn para botões só de ícone. Aparece no hover e no foco pelo teclado;
 * no toque, o Radix não abre, então não atrapalha no celular.
 */
export function Dica({ texto, lado = "bottom", desligada = false, children }: DicaProps) {
  const provida = useContext(DicasProvidas)
  const dica = (
    <Tooltip open={desligada ? false : undefined}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={lado} sideOffset={6}>
        {texto}
      </TooltipContent>
    </Tooltip>
  )
  if (provida) return dica
  return <TooltipProvider delayDuration={ATRASO_DA_DICA_MS}>{dica}</TooltipProvider>
}
