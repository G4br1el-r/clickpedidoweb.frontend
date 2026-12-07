import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function RotuloQueTroca({
  mostrarPrimeiro,
  primeiro,
  segundo,
  classePrimeiro,
  classeSegundo,
  className,
}: {
  mostrarPrimeiro: boolean
  primeiro: ReactNode
  segundo: ReactNode
  classePrimeiro?: string
  classeSegundo?: string
  className?: string
}) {
  const lado = (visivel: boolean, conteudo: ReactNode, classe?: string) => (
    <span
      aria-hidden={visivel ? undefined : true}
      className={cn(
        "col-start-1 row-start-1 transition-opacity duration-150 ease-saida motion-reduce:transition-none",
        classe,
        visivel ? "opacity-100" : "opacity-0",
      )}
    >
      {conteudo}
    </span>
  )
  return (
    <span className={cn("inline-grid whitespace-nowrap", className)}>
      {lado(mostrarPrimeiro, primeiro, classePrimeiro)}
      {lado(!mostrarPrimeiro, segundo, classeSegundo)}
    </span>
  )
}
