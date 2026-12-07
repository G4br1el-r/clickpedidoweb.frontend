"use client"

import {
  BeefIcon,
  ChevronsUpDownIcon,
  PillIcon,
  PizzaIcon,
  SandwichIcon,
  ScissorsIcon,
  WineIcon,
} from "lucide-react"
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
import { plural } from "@/lib/formato"
import { ehLojaId, LOJAS, type LojaId, useLojaAtual, useLojaBase } from "@/lib/loja-atual"
import { contarItens } from "@/lib/sacola"
import { type SegmentoId, segmentos } from "@/lib/segmentos"
import { cn } from "@/lib/utils"
import { ConfirmarTroca, useTrocaComSacola } from "./troca-com-sacola"

export const ICONES: Record<SegmentoId, typeof PizzaIcon> = {
  pizzaria: PizzaIcon,
  farmacia: PillIcon,
  adega: WineIcon,
  acougue: BeefIcon,
  salao: ScissorsIcon,
  lanchonete: SandwichIcon,
}

export function SeletorLoja({ className }: { className?: string }) {
  const loja = useLojaBase()
  const escolherLoja = useLojaAtual((estado) => estado.escolher)
  const escolher = (id: LojaId) => {
    escolherLoja(id)
    const nome = LOJAS.find((item) => item.loja.id === id)?.loja.nome
    toast(`Loja trocada para ${nome}`)
  }
  const { itens, pendente, pedir, cancelar, confirmar } = useTrocaComSacola(escolher)
  const Icone = ICONES[loja.segmento]
  const destino = LOJAS.find((item) => item.loja.id === pendente)?.loja

  function trocar(id: LojaId) {
    if (id !== loja.id) pedir(id)
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Loja: ${loja.nome}`}
            className={cn("h-11 gap-1.5 rounded-full px-3", className)}
          >
            <Icone data-icon="inline-start" />
            <span className="max-w-36 truncate sm:max-w-40">{loja.nome}</span>
            <ChevronsUpDownIcon className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Ver a loja de demonstração
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup
            value={loja.id}
            onValueChange={(valor) => {
              if (ehLojaId(valor)) trocar(valor)
            }}
          >
            {LOJAS.map(({ loja: opcao }) => {
              const IconeOpcao = ICONES[opcao.segmento]
              return (
                <DropdownMenuRadioItem
                  key={opcao.id}
                  value={opcao.id}
                  className="cursor-pointer gap-2.5 py-2"
                >
                  <IconeOpcao className="text-muted-foreground" />
                  <span className="grid leading-tight">
                    <span className="font-medium">{opcao.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      {segmentos[opcao.segmento].nome}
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
        titulo={`Trocar para ${destino?.nome}?`}
        descricao={`A sacola é de uma loja só: ${plural(contarItens(itens), "item", "itens")} da ${loja.nome} sai da sacola.`}
        continuar={`Continuar na ${loja.nome}`}
        aoCancelar={cancelar}
        aoConfirmar={confirmar}
      />
    </>
  )
}
