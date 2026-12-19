"use client"

import { EllipsisIcon, PrinterIcon, ReceiptTextIcon } from "lucide-react"
import Link from "next/link"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Carregador } from "../movimento/carregador"

export function MenuMais({
  imprimindo,
  desabilitado = false,
  aoImprimir,
}: {
  imprimindo: boolean
  desabilitado?: boolean
  aoImprimir: () => void
}) {
  return (
    <DropdownMenu>
      <Dica texto="Mais ações">
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Mais ações"
            className="min-h-11 min-w-11 md:hidden"
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
      </Dica>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          disabled={desabilitado || imprimindo}
          onSelect={aoImprimir}
          className="min-h-11"
        >
          {imprimindo ? (
            <Carregador variante="papel" decorativo className="size-4" />
          ) : (
            <PrinterIcon />
          )}
          {imprimindo ? "Montando a folha" : "Imprimir"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/admin/pedidos">
            <ReceiptTextIcon />
            Pedidos
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
