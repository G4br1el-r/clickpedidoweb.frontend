"use client"

import { useEffect } from "react"
import { useConsultaDeTela } from "@/hooks/use-consulta-de-tela"
import { useSugestoesDaSacola } from "@/hooks/use-sugestoes-da-sacola"
import { plural } from "@/lib/formato"
import { contarItens, useSacola } from "@/lib/sacola"
import { ID_COLUNA_SACOLA, useIlhaSacola } from "./ilha-sacola"
import { ConteudoSacola } from "./sacola-sheet"

const CONSULTA_COLUNA = "(min-width: 1024px)"

export function ColunaSacola({ aoContinuar }: { aoContinuar: () => void }) {
  const quantidade = useSacola((estado) => contarItens(estado.itens))
  const sugestoes = useSugestoesDaSacola()
  const larga = useConsultaDeTela(CONSULTA_COLUNA)
  const definirColunaVisivel = useIlhaSacola((estado) => estado.definirColunaVisivel)

  useEffect(() => {
    definirColunaVisivel(larga)
    return () => definirColunaVisivel(false)
  }, [larga, definirColunaVisivel])

  return (
    <aside
      id={ID_COLUNA_SACOLA}
      tabIndex={-1}
      aria-label="Sua sacola"
      data-testid="coluna-sacola"
      className="hidden outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset lg:block"
    >
      <div
        data-testid="painel-coluna-sacola"
        className="sticky top-[82px] flex max-h-[calc(100dvh-98px)] flex-col border-l border-border/70"
      >
        <div className="px-5 pt-1 pb-3">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Sua sacola</h2>
          <p className="text-sm text-muted-foreground">{plural(quantidade, "item", "itens")}</p>
        </div>
        <ConteudoSacola aoContinuar={aoContinuar} sugestoes={sugestoes} realcarNovas />
      </div>
    </aside>
  )
}
