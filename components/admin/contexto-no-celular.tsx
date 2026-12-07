"use client"

import { ChevronsUpDownIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { type GrupoDeContexto, useGruposDeContexto } from "./opcoes-de-contexto"

function GrupoEmFolha({ grupo, aoEscolher }: { grupo: GrupoDeContexto; aoEscolher: () => void }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="px-1 text-xs font-medium text-muted-foreground">{grupo.titulo}</h3>
      <div role="radiogroup" aria-label={grupo.titulo} className="flex flex-col">
        {grupo.opcoes.map(({ valor, rotulo, detalhe, icone: Icone }) => {
          const marcado = valor === grupo.valor
          return (
            <label
              key={valor}
              className={cn(
                "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                marcado ? "bg-muted" : "active:bg-muted/60",
              )}
            >
              <input
                type="radio"
                name={grupo.titulo}
                checked={marcado}
                onChange={() => {
                  grupo.escolher(valor)
                  aoEscolher()
                }}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
              {Icone && <Icone className="size-4 shrink-0 text-muted-foreground" />}
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-medium">{rotulo}</span>
                <span className="truncate text-xs text-muted-foreground">{detalhe}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "h-5 w-[3px] rounded-full",
                  marcado ? "bg-foreground" : "bg-transparent",
                )}
              />
            </label>
          )
        })}
      </div>
    </div>
  )
}

export function ContextoNoCelular() {
  const [aberto, setAberto] = useState(false)
  const { filial, segmento, usuario, resumo } = useGruposDeContexto()
  const grupos = [filial, segmento, usuario].filter(
    (grupo): grupo is GrupoDeContexto => grupo !== null,
  )

  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-10 min-w-0 max-w-44 justify-between gap-2 px-2.5 text-left"
        >
          <span className="sr-only">Contexto do painel: </span>
          <span className="grid min-w-0 leading-tight">
            <span className="truncate text-sm font-medium">{resumo.segmento}</span>
            <span className="sr-only">, </span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              {resumo.filial}
            </span>
          </span>
          <ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Contexto do painel</SheetTitle>
          <SheetDescription>Escolha o que o painel mostra agora.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4 pb-6">
          {grupos.map((grupo) => (
            <GrupoEmFolha key={grupo.titulo} grupo={grupo} aoEscolher={() => setAberto(false)} />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
