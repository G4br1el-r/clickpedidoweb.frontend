"use client"

import NumberFlow from "@number-flow/react"
import type { StatusPedido } from "@/lib/admin/dados/tipos"
import { tomDoStatus } from "@/lib/admin/regras/status"
import { cn } from "@/lib/utils"
import { Traco } from "./traco"

export type ItemDeKpi = { status: StatusPedido; titulo: string; total: number }

function Conteudo({ item, grande }: { item: ItemDeKpi; grande: boolean }) {
  return (
    <>
      <span className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
        <Traco tom={tomDoStatus(item.status)} />
        {item.titulo}
      </span>{" "}
      <span
        className={cn(
          "font-semibold tracking-[-0.02em] tabular-nums",
          grande ? "text-5xl" : "text-3xl",
        )}
      >
        <NumberFlow value={item.total} />
      </span>
    </>
  )
}

/**
 * Um número para cada etapa do pedido, para bater o olho. Com `aoEscolher`, cada número é um
 * botão (marca a etapa escolhida); sem ele, é só leitura, como na tela de televisão.
 */
export function FaixaDeKpis({
  itens,
  escolhido = null,
  aoEscolher,
  grande = false,
}: {
  itens: readonly ItemDeKpi[]
  escolhido?: StatusPedido | null
  aoEscolher?: (status: StatusPedido) => void
  grande?: boolean
}) {
  return (
    <section
      aria-label="Resumo por status"
      className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border/70 py-3 sm:grid-cols-4 lg:grid-flow-col lg:auto-cols-fr lg:divide-x lg:divide-border/70 lg:gap-x-0"
    >
      {itens.map((item) => {
        const nome = `${item.titulo} ${item.total}`
        const classes = "flex flex-col gap-1 lg:px-4 lg:first:pl-0 lg:last:pr-0"
        return aoEscolher ? (
          <button
            key={item.status}
            type="button"
            aria-pressed={escolhido === item.status}
            onClick={() => aoEscolher(item.status)}
            className={cn(
              classes,
              "-mx-2 rounded-lg px-2 py-1 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:bg-muted lg:mx-0",
            )}
          >
            <Conteudo item={item} grande={grande} />
          </button>
        ) : (
          <div key={item.status} role="img" aria-label={nome} className={classes}>
            <Conteudo item={item} grande={grande} />
          </div>
        )
      })}
    </section>
  )
}
