"use client"

import { ChevronsUpDownIcon, MapPinIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Filial } from "@/lib/filiais/tipos"
import { useFiliaisAtivasDaLoja, useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { plural } from "@/lib/formato"
import { useFilial, useLoja, useSegmentoDaLoja } from "@/lib/loja-atual"
import { contarItens } from "@/lib/sacola"
import { segmentos } from "@/lib/segmentos"
import { cn } from "@/lib/utils"
import { ICONES } from "./seletor-loja"
import { ConfirmarTroca, useTrocaComSacola } from "./troca-com-sacola"

const UMA_FILIAL = 1

export function SeletorFilial({ className }: { className?: string }) {
  const lojaId = useSegmentoDaLoja()
  const loja = useLoja()
  const atual = useFilial()
  const filiais = useFiliaisAtivasDaLoja(lojaId)
  const escolher = useFilialDaVitrine((estado) => estado.escolher)
  const { itens, pendente, pedir, cancelar, confirmar } = useTrocaComSacola<Filial>((filial) => {
    escolher(lojaId, filial.id)
    toast(`Filial trocada para ${filial.nome}`)
  })

  if (filiais.length <= UMA_FILIAL) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={atual ? `Filial: ${atual.nome}` : "Escolher filial"}
            className={cn("h-11 gap-1.5 rounded-full px-3", className)}
          >
            <MapPinIcon data-icon="inline-start" />
            <span className="max-w-44 truncate">
              {atual ? `Filial ${atual.nome} · trocar` : "Escolher filial"}
            </span>
            <ChevronsUpDownIcon className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Filial da loja
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup
            value={atual?.id ?? ""}
            onValueChange={(id) => {
              const destino = filiais.find((filial) => filial.id === id)
              if (destino && destino.id !== atual?.id) pedir(destino)
            }}
          >
            {filiais.map((filial) => {
              const Icone = ICONES[filial.segmento]
              return (
                <DropdownMenuRadioItem
                  key={filial.id}
                  value={filial.id}
                  className="cursor-pointer gap-2.5 py-2"
                >
                  <Icone className="text-muted-foreground" />
                  <span className="grid leading-tight">
                    <span className="font-medium">{filial.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      {segmentos[filial.segmento].nome}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmarTroca
        aberto={pendente !== null}
        titulo={`Trocar para ${pendente?.nome ?? ""}?`}
        descricao={`A sacola é de uma filial só: ${plural(contarItens(itens), "item", "itens")} da filial ${atual?.nome ?? loja.nome} sai da sacola.`}
        continuar={`Continuar na filial ${atual?.nome ?? loja.nome}`}
        aoCancelar={cancelar}
        aoConfirmar={confirmar}
      />
    </>
  )
}
