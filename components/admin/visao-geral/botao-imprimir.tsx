"use client"

import { PrinterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Carregador } from "../movimento/carregador"

export function BotaoImprimir({
  imprimindo,
  desabilitado = false,
  aoClicar,
}: {
  imprimindo: boolean
  desabilitado?: boolean
  aoClicar: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn("max-md:min-h-11", imprimindo && "disabled:opacity-100")}
      aria-busy={imprimindo || undefined}
      disabled={desabilitado || imprimindo}
      onClick={aoClicar}
    >
      {imprimindo ? (
        <Carregador variante="papel" rotulo="Preparando a impressão" className="size-4" />
      ) : (
        <PrinterIcon data-icon="inline-start" />
      )}
      Imprimir
    </Button>
  )
}
