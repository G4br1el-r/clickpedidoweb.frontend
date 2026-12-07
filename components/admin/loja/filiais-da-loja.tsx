"use client"

import { MapPinIcon, PhoneIcon, SettingsIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useLoja } from "@/lib/admin/dados/consultas"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { formatarTelefone } from "@/lib/admin/regras/mensagens"
import { buscarSegmento } from "@/lib/admin/segmentos-painel"
import type { Filial } from "@/lib/filiais/tipos"
import { Traco } from "../traco"

function CartaoDaFilial({ filial }: { filial: Filial }) {
  const { data: loja } = useLoja(filial.id)
  return (
    <li
      aria-label={filial.nome}
      className="flex flex-col gap-4 rounded-xl border border-border/70 bg-card p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="truncate text-base font-semibold tracking-[-0.01em]">{filial.nome}</h2>
          <span className="text-[13px] text-muted-foreground">
            {buscarSegmento(filial.segmento).nome}
          </span>
        </div>
        {loja ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium">
            <Traco tom={loja.aberta ? "pronto" : "cancelado"} />
            {loja.aberta ? "Aberta" : "Fechada"}
          </span>
        ) : (
          <Skeleton className="h-4 w-16" />
        )}
      </div>
      {loja ? (
        <dl className="flex flex-col gap-1.5 text-[13px] text-muted-foreground">
          <div className="flex items-start gap-2">
            <dt>
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Endereço</span>
            </dt>
            <dd>{loja.endereco}</dd>
          </div>
          <div className="flex items-start gap-2">
            <dt>
              <PhoneIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Telefone</span>
            </dt>
            <dd className="tabular-nums">{formatarTelefone(loja.telefone)}</dd>
          </div>
        </dl>
      ) : (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start max-md:h-11"
        onClick={() => useFilialAtual.getState().escolher(filial.id)}
      >
        <SettingsIcon data-icon="inline-start" />
        Configurar
      </Button>
    </li>
  )
}

export function FiliaisDaLoja() {
  const { escopo } = useEscopoDoAdmin()
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {escopo.emEscopo.map((filial) => (
        <CartaoDaFilial key={filial.id} filial={filial} />
      ))}
    </ul>
  )
}
