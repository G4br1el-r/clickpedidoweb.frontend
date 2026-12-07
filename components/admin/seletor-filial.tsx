"use client"

import { ChevronsUpDownIcon, StoreIcon } from "lucide-react"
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
import { useGruposDeContexto } from "./opcoes-de-contexto"

export function SeletorFilial() {
  const { filial, resumo } = useGruposDeContexto()

  if (!filial) {
    return (
      <span
        data-testid="filial-fixa"
        className="hidden h-8 max-w-40 items-center gap-1.5 truncate px-2.5 text-sm text-muted-foreground sm:inline-flex"
      >
        <StoreIcon className="size-4 shrink-0" />
        <span className="truncate">{resumo.filial}</span>
      </span>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Filial: ${resumo.filial}`}
          className="gap-1.5"
        >
          <StoreIcon data-icon="inline-start" />
          <span className="hidden max-w-32 truncate sm:inline">{resumo.filial}</span>
          <ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Ver os números de
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={filial.valor} onValueChange={filial.escolher}>
          {filial.opcoes.map(({ valor, rotulo, detalhe, icone: Icone }) => (
            <DropdownMenuRadioItem
              key={valor}
              value={valor}
              className="cursor-pointer gap-2.5 py-2"
            >
              {Icone && <Icone className="text-muted-foreground" />}
              <span className="grid leading-tight">
                <span className="font-medium">{rotulo}</span>
                <span className="text-xs text-muted-foreground">{detalhe}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
