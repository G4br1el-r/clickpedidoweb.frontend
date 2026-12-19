"use client"

import { LayoutGridIcon, ListIcon } from "lucide-react"
import { Dica } from "@/components/dica"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useVisaoDoCatalogo, type VisaoDoCatalogo } from "@/lib/admin/visao-do-catalogo"

/** Escolha entre ver as mesas em cards ou em lista. */
export function AlternarVisao() {
  const visao = useVisaoDoCatalogo((estado) => estado.visao)
  const escolher = useVisaoDoCatalogo((estado) => estado.escolher)

  return (
    <ToggleGroup
      type="single"
      variant="segmento"
      size="sm"
      aria-label="Visualização"
      value={visao}
      onValueChange={(valor) => valor && escolher(valor as VisaoDoCatalogo)}
    >
      <Dica texto="Cards">
        <ToggleGroupItem value="cards" aria-label="Cards">
          <LayoutGridIcon />
        </ToggleGroupItem>
      </Dica>
      <Dica texto="Lista">
        <ToggleGroupItem value="lista" aria-label="Lista">
          <ListIcon />
        </ToggleGroupItem>
      </Dica>
    </ToggleGroup>
  )
}
