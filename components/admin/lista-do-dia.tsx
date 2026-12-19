"use client"

import { format } from "date-fns"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { rotuloCanal } from "@/lib/admin/regras/rotulos"
import { rotuloStatus, tomDoStatus } from "@/lib/admin/regras/status"
import { emReais } from "@/lib/formato"
import { EtiquetaDeFilial } from "./filial-do-cadastro"
import { Traco } from "./traco"

/** Todos os pedidos de hoje numa lista só: o que anda, o que foi feito e o que foi cancelado. */
export function ListaDoDia({
  pedidos,
  aoAbrir,
}: {
  pedidos: Pedido[]
  aoAbrir: (pedido: Pedido) => void
}) {
  if (pedidos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-3 py-10 text-center text-sm text-muted-foreground">
        Nenhum pedido para mostrar.
      </p>
    )
  }
  return (
    <ul aria-label="Pedidos de hoje" className="flex flex-col divide-y divide-border/70">
      {pedidos.map((pedido) => (
        <li key={`${pedido.filialId ?? ""}:${pedido.id}`}>
          <button
            type="button"
            aria-label={`Abrir pedido #${pedido.numero}`}
            onClick={() => aoAbrir(pedido)}
            className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-3 text-left text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <Traco tom={tomDoStatus(pedido.status)} className="h-4" />
            <span className="w-14 shrink-0 font-semibold tabular-nums">#{pedido.numero}</span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium">{pedido.cliente.nome}</span>
              <span className="text-muted-foreground"> · {rotuloCanal(pedido.tipo)}</span>
            </span>
            <EtiquetaDeFilial filialId={pedido.filialId} />
            <span className="hidden w-12 shrink-0 text-muted-foreground tabular-nums sm:block">
              {format(new Date(pedido.criadoEm), "HH:mm")}
            </span>
            <span className="w-36 shrink-0 text-right text-[13px]">
              {rotuloStatus(pedido.tipo, pedido.status)}
            </span>
            <span className="w-24 shrink-0 text-right font-medium tabular-nums">
              {emReais(pedido.total)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
