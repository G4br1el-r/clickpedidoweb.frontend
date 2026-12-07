"use client"

import { ChevronsUpDownIcon, FlaskConicalIcon } from "lucide-react"
import { Fragment } from "react"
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
import { type GrupoDeContexto, useGruposDeContexto } from "./opcoes-de-contexto"

function GrupoEmMenu({ grupo }: { grupo: GrupoDeContexto }) {
  return (
    <>
      <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
        {grupo.titulo}
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup value={grupo.valor} onValueChange={grupo.escolher}>
        {grupo.opcoes.map(({ valor, rotulo, detalhe, icone: Icone }) => (
          <DropdownMenuRadioItem key={valor} value={valor} className="cursor-pointer gap-2.5 py-2">
            {Icone && <Icone className="text-muted-foreground" />}
            <span className="grid leading-tight">
              <span className="font-medium">{rotulo}</span>
              <span className="text-xs text-muted-foreground">{detalhe}</span>
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  )
}

export function MenuDemonstracao() {
  const { usuario, segmento } = useGruposDeContexto()
  const grupos = [usuario, segmento].filter((grupo): grupo is GrupoDeContexto => grupo !== null)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Demonstração"
          className="gap-1.5"
        >
          <FlaskConicalIcon data-icon="inline-start" />
          <span aria-hidden="true" className="hidden lg:inline">
            Demonstração
          </span>
          <ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[min(32rem,var(--radix-dropdown-menu-content-available-height))] w-72"
      >
        {grupos.map((grupo, indice) => (
          <Fragment key={grupo.titulo}>
            {indice > 0 && <DropdownMenuSeparator />}
            <GrupoEmMenu grupo={grupo} />
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
