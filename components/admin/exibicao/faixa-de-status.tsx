import { ChefHatIcon } from "lucide-react"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { minutosEmPreparo } from "@/lib/admin/regras/cozinha"
import { rotuloStatus, type TomStatus, tomDoStatus } from "@/lib/admin/regras/status"
import { cn } from "@/lib/utils"
import { Traco } from "../traco"

const ESTILO: Partial<Record<TomStatus, string>> = {
  novo: "bg-foreground/[0.06] text-foreground",
  preparo: "bg-(--tom-preparo)/18 text-(--tom-preparo-texto)",
  pronto: "bg-(--tom-pronto)/14 text-foreground",
  caminho: "bg-(--tom-caminho)/14 text-foreground",
}

/** A identidade de cada etapa: quem ainda não começou, quem está no fogo e há quanto tempo. */
export function FaixaDeStatus({
  pedido,
  agora,
  className,
}: {
  pedido: Pedido
  agora: Date
  className?: string
}) {
  const tom = tomDoStatus(pedido.status)
  const minutos = minutosEmPreparo(pedido, agora)
  return (
    <div
      data-testid="faixa-de-status"
      data-tom={tom}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 text-sm font-semibold",
        ESTILO[tom] ?? "bg-foreground/[0.06] text-foreground",
        className,
      )}
    >
      {tom === "preparo" ? (
        <ChefHatIcon className="size-4" aria-hidden="true" />
      ) : (
        <Traco tom={tom} />
      )}
      <span>{rotuloStatus(pedido.tipo, pedido.status)}</span>
      {minutos !== null && (
        <span className="ml-auto font-medium tabular-nums">{`Preparando há ${minutos} min`}</span>
      )}
    </div>
  )
}
