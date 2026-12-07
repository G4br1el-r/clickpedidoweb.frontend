"use client"

import { ChevronDownIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { type Alerta, type AlertaId, priorizarAlertas } from "@/lib/admin/regras/dashboard/alertas"
import type { TomStatus } from "@/lib/admin/regras/status"
import { Traco } from "../traco"

const TOM: Record<AlertaId, TomStatus> = {
  atrasados: "cancelado",
  "pagamento-pendente": "preparo",
  "estoque-zerado": "cancelado",
  "estoque-baixo": "preparo",
  lotes: "preparo",
  receitas: "preparo",
  pesagem: "preparo",
  "loja-fechada": "cancelado",
  "meta-em-risco": "preparo",
}

function LinhaDeAlerta({ alerta }: { alerta: Alerta }) {
  return (
    <li className="flex items-center gap-3 border-border/70 py-3 text-sm not-first:border-t">
      <Traco tom={TOM[alerta.id]} />
      <span className="min-w-0 flex-1">{alerta.texto}</span>
      <Link
        href={alerta.acao.href}
        className="alvo-toque relative shrink-0 font-medium underline-offset-4 hover:underline"
      >
        {alerta.acao.rotulo}
      </Link>
    </li>
  )
}

export function FaixaAtencao({ alertas }: { alertas: Alerta[] }) {
  const id = useId()
  const [aberta, setAberta] = useState(false)
  if (alertas.length === 0) return null
  const { visiveis, restantes } = priorizarAlertas(alertas)
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-[15px] font-semibold tracking-[-0.01em]">
        Precisa de atenção
      </h2>
      <Collapsible open={aberta} onOpenChange={setAberta} className="border-y border-border/70">
        <ul className="flex flex-col">
          {visiveis.map((alerta) => (
            <LinhaDeAlerta key={alerta.id} alerta={alerta} />
          ))}
        </ul>
        {restantes.length > 0 && (
          <>
            <CollapsibleContent className="altura-suave">
              <ul className="flex flex-col border-t border-border/70">
                {restantes.map((alerta) => (
                  <LinhaDeAlerta key={alerta.id} alerta={alerta} />
                ))}
              </ul>
            </CollapsibleContent>
            <CollapsibleTrigger className="flex min-h-11 w-full cursor-pointer items-center gap-2 border-t border-border/70 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-9">
              {aberta ? "Mostrar menos" : `+${restantes.length} ver todos`}
              <ChevronDownIcon
                aria-hidden="true"
                className="size-4 transition-transform duration-200 ease-saida data-[open=true]:rotate-180"
                data-open={aberta}
              />
            </CollapsibleTrigger>
          </>
        )}
      </Collapsible>
    </section>
  )
}
