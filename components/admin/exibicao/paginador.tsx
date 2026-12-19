"use client"

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const PRIMEIRA = 0
const PASSO = 1
const MAXIMO_DE_PONTOS = 12

/** Setas, "Página 1 de 3" e uma bolinha por página. Nas pontas, a seta dá a volta. */
export function Paginador({
  pagina,
  total,
  aoMudar,
  grande,
}: {
  pagina: number
  total: number
  aoMudar: (pagina: number) => void
  grande?: boolean
}) {
  const ultima = total - PASSO
  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-3">
      <Button
        type="button"
        variant="outline"
        size={grande ? "icon-lg" : "icon"}
        aria-label="Página anterior"
        onClick={() => aoMudar(pagina === PRIMEIRA ? ultima : pagina - PASSO)}
      >
        <ChevronLeftIcon />
      </Button>
      <span className={cn("tabular-nums", grande ? "text-lg font-medium" : "text-sm")}>
        {`Página ${pagina + PASSO} de ${total}`}
      </span>
      {total <= MAXIMO_DE_PONTOS && (
        <ol className="flex items-center gap-1.5">
          {Array.from({ length: total }, (_, indice) => indice).map((indice) => (
            <li key={indice}>
              <button
                type="button"
                aria-label={`Ir para a página ${indice + PASSO}`}
                aria-current={indice === pagina ? "page" : undefined}
                onClick={() => aoMudar(indice)}
                className="flex size-5 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span
                  className={cn(
                    "size-2 rounded-full transition-colors",
                    indice === pagina ? "bg-foreground" : "bg-foreground/25",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
      )}
      <Button
        type="button"
        variant="outline"
        size={grande ? "icon-lg" : "icon"}
        aria-label="Próxima página"
        onClick={() => aoMudar(pagina === ultima ? PRIMEIRA : pagina + PASSO)}
      >
        <ChevronRightIcon />
      </Button>
    </nav>
  )
}
