"use client"

import { StarIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { vibrar } from "@/lib/haptico"
import { cn } from "@/lib/utils"

const NOTAS = [1, 2, 3, 4, 5]
const NOTA_MAXIMA = NOTAS.length

function Estrelas({ nota }: { nota: number }) {
  return (
    <span className="flex items-center gap-1" aria-hidden="true">
      {NOTAS.map((valor) => (
        <StarIcon
          key={valor}
          className={cn(
            "size-5",
            valor <= nota ? "fill-foreground text-foreground" : "text-border",
          )}
        />
      ))}
    </span>
  )
}

export function Avaliacao() {
  const [nota, setNota] = useState<number | null>(null)

  function avaliar(valor: number) {
    setNota(valor)
    vibrar()
    toast.success("Obrigado pela avaliação!")
  }

  if (nota !== null) {
    return (
      <div
        role="status"
        className="flex min-h-11 items-center gap-3 text-[15px] text-muted-foreground"
      >
        <Estrelas nota={nota} />
        Você avaliou com {nota} de {NOTA_MAXIMA} estrelas
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p className="text-[15px] font-medium">Como foi?</p>
      <div className="flex items-center">
        {NOTAS.map((valor) => (
          <button
            key={valor}
            type="button"
            aria-label={`${valor} de ${NOTA_MAXIMA} estrelas`}
            className="group/estrela grid size-11 place-items-center rounded-full outline-none transition-transform duration-150 ease-saida focus-visible:ring-2 focus-visible:ring-ring active:scale-90 motion-reduce:transition-none"
            onClick={() => avaliar(valor)}
          >
            <StarIcon
              aria-hidden="true"
              className={cn(
                "size-6 text-muted-foreground transition-colors duration-150 group-hover/estrela:fill-foreground group-hover/estrela:text-foreground",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
