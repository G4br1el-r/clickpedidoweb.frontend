"use client"

import { differenceInMinutes } from "date-fns"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { rotuloDaMesa } from "@/lib/admin/regras/comandas"
import { rotuloCanal } from "@/lib/admin/regras/rotulos"
import { rotuloStatus, tomDoStatus } from "@/lib/admin/regras/status"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { emReais } from "@/lib/formato"
import { Traco } from "../traco"

const resumoDosItens = (pedido: Pedido) =>
  pedido.itens.map((item) => `${item.quantidade}× ${item.nome}`).join(", ")

const origem = (pedido: Pedido) => (pedido.mesa ? rotuloDaMesa(pedido) : rotuloCanal(pedido.tipo))

/** Os pedidos em linhas: número, canal, cliente, itens, status, tempo e (na Fila) o total. */
export function TabelaDePedidos({
  pedidos,
  agora,
  mostrarTotal = true,
  aoAbrir,
}: {
  pedidos: Pedido[]
  agora: Date
  mostrarTotal?: boolean
  aoAbrir: (pedido: Pedido) => void
}) {
  return (
    <Table aria-label="Pedidos">
      <TableHeader>
        <TableRow>
          <TableHead>Pedido</TableHead>
          <TableHead>Origem</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Itens</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Tempo</TableHead>
          {mostrarTotal && <TableHead className="text-right">Total</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {pedidos.map((pedido) => (
          <TableRow
            key={chaveDaLinha(pedido)}
            onClick={() => aoAbrir(pedido)}
            className="cursor-pointer"
          >
            <TableCell className="font-semibold tabular-nums">
              <button
                type="button"
                aria-label={`Abrir pedido #${pedido.numero}`}
                onClick={(evento) => {
                  evento.stopPropagation()
                  aoAbrir(pedido)
                }}
                className="cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                #{pedido.numero}
              </button>
            </TableCell>
            <TableCell>{origem(pedido)}</TableCell>
            <TableCell>{pedido.cliente.nome}</TableCell>
            <TableCell className="max-w-72 truncate text-muted-foreground">
              {resumoDosItens(pedido)}
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <Traco tom={tomDoStatus(pedido.status)} className="h-4" />
                {rotuloStatus(pedido.tipo, pedido.status)}
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {`${Math.max(0, differenceInMinutes(agora, new Date(pedido.criadoEm)))} min`}
            </TableCell>
            {mostrarTotal && (
              <TableCell className="text-right font-medium tabular-nums">
                {emReais(pedido.total)}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
