"use client"

import { DeleteIcon } from "lucide-react"
import { type KeyboardEvent, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { PESOS_EM_GRAMAS, precoDoPeso, rotuloDoPeso } from "@/lib/acougue"
import type { Produto } from "@/lib/admin/dados/tipos"
import { digitarPeso, type ItemVenda, pesoEmQuilos, type TeclaDoPeso } from "@/lib/admin/regras/pdv"
import { emReais } from "@/lib/formato"

const TECLAS: readonly TeclaDoPeso[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "limpar",
  "0",
  "apagar",
]
const DIGITO = /^[0-9]$/

export function JanelaPeso({
  produto,
  precoKg,
  opcoes = [],
  observacao,
  aoFechar,
  aoAdicionar,
}: {
  produto: Produto
  precoKg: number
  opcoes?: string[]
  observacao?: string
  aoFechar: () => void
  aoAdicionar: (item: Omit<ItemVenda, "chave">) => void
}) {
  const [gramas, setGramas] = useState(0)
  const digitar = (tecla: TeclaDoPeso) => setGramas((atual) => digitarPeso(atual, tecla))
  const total = precoDoPeso(precoKg, gramas)

  const adicionar = () => {
    if (gramas === 0) return
    aoAdicionar({
      produtoId: produto.id,
      nome: produto.nome,
      quantidade: 1,
      precoUnitario: total,
      opcoes,
      ...(observacao ? { observacao } : {}),
      pesoGramas: gramas,
    })
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (DIGITO.test(evento.key)) {
      evento.preventDefault()
      digitar(evento.key as TeclaDoPeso)
    } else if (evento.key === "Backspace") {
      evento.preventDefault()
      digitar("apagar")
    } else if (evento.key === "Enter") {
      evento.preventDefault()
      adicionar()
    }
  }

  return (
    <Dialog open onOpenChange={(aberta) => !aberta && aoFechar()}>
      <DialogContent className="gap-4 sm:max-w-sm" onKeyDown={aoTeclar}>
        <DialogHeader>
          <DialogTitle>Pesar {produto.nome}</DialogTitle>
          <DialogDescription>
            {emReais(precoKg)} o quilo. Digite o peso como na balança, em gramas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-baseline justify-between rounded-lg bg-muted px-4 py-3">
          <output
            aria-live="polite"
            aria-label="Peso"
            className="text-3xl font-semibold tabular-nums"
          >
            {pesoEmQuilos(gramas)}
          </output>
          <span className="text-base font-medium tabular-nums">{emReais(total)}</span>
        </div>

        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">Pesos prontos</legend>
          {PESOS_EM_GRAMAS.map((peso) => (
            <Button
              key={peso}
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={gramas === peso}
              onClick={() => setGramas(peso)}
            >
              {rotuloDoPeso(peso)}
            </Button>
          ))}
        </fieldset>

        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="sr-only">Teclado do peso</legend>
          {TECLAS.map((tecla) => (
            <Button
              key={tecla}
              type="button"
              variant={tecla === "limpar" || tecla === "apagar" ? "ghost" : "outline"}
              className="h-12 text-lg tabular-nums active:scale-[0.97]"
              aria-label={tecla === "apagar" ? "Apagar" : undefined}
              onClick={() => digitar(tecla)}
            >
              {tecla === "apagar" ? <DeleteIcon /> : tecla === "limpar" ? "Limpar" : tecla}
            </Button>
          ))}
        </fieldset>

        <DialogFooter>
          <Button type="button" className="w-full" disabled={gramas === 0} onClick={adicionar}>
            Incluir na venda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
