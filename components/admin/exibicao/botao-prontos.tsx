"use client"

import { CheckCheckIcon } from "lucide-react"
import type { ReactElement } from "react"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import type { Pedido } from "@/lib/admin/dados/tipos"

/** Os prontos saem do quadro: um botão abre a lista deles, com as mesmas ações dos cards. */
export function BotaoProntos({
  pedidos,
  renderCard,
}: {
  pedidos: Pedido[]
  renderCard: (pedido: Pedido) => ReactElement
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <CheckCheckIcon data-icon="inline-start" />
          Ver prontos
          <span className="tabular-nums">{pedidos.length}</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Prontos</SheetTitle>
          <SheetDescription>
            {pedidos.length === 0
              ? "Nenhum pedido pronto agora."
              : "Esperando serem servidos ou retirados."}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-4">
          {pedidos.map((pedido) => renderCard(pedido))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
