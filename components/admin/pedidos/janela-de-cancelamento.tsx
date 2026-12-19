"use client"

import { useState } from "react"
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { MotivoCancelamento } from "@/lib/admin/dados/tipos"
import { MOTIVOS_CANCELAMENTO, rotuloMotivo } from "@/lib/admin/regras/rotulos"

export function JanelaDeCancelamento({
  aberta,
  aoMudar,
  titulo,
  descricao = "O pedido sai da fila e da cozinha. Se já estava pago, o pagamento continua registrado.",
  aoConfirmar,
}: {
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  titulo: string
  descricao?: string
  aoConfirmar: (motivo: MotivoCancelamento | undefined) => void
}) {
  const [motivo, setMotivo] = useState<MotivoCancelamento | "">("")
  return (
    <AlertDialog
      open={aberta}
      onOpenChange={(abrir) => {
        if (!abrir) setMotivo("")
        aoMudar(abrir)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <p id="motivo-cancelamento" className="text-sm font-medium">
            Motivo <span className="font-normal text-muted-foreground">(opcional)</span>
          </p>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={2}
            aria-labelledby="motivo-cancelamento"
            value={motivo}
            onValueChange={(valor) => setMotivo(valor as MotivoCancelamento | "")}
            className="flex-wrap justify-start"
          >
            {MOTIVOS_CANCELAMENTO.map((item) => (
              <ToggleGroupItem key={item} value={item}>
                {rotuloMotivo(item)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => aoConfirmar(motivo || undefined)}>
            Sim, cancelar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
