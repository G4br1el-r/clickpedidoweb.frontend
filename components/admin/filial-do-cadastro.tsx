"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Filial, FilialId } from "@/lib/filiais/tipos"

export function EtiquetaDeFilial({ filialId }: { filialId?: FilialId }) {
  const { escopo, filiais } = useEscopoDoAdmin()
  const filial = filiais.find((candidata) => candidata.id === filialId)
  if (!escopo.consolidado || !filial) return null
  return <Badge variant="outline">{filial.nome}</Badge>
}

export function useFilialDoCadastro(daLinha?: FilialId) {
  const { escopo } = useEscopoDoAdmin()
  const [escolhida, escolher] = useState<FilialId | undefined>(undefined)
  const filialId = daLinha ?? escopo.ativa?.id ?? escolhida
  return {
    filialId,
    escolher,
    precisaEscolher: escopo.consolidado && daLinha === undefined,
    pronto: filialId !== undefined,
  }
}

export function SeletorDeFilialDoCadastro({
  valor,
  aoMudar,
  servePara,
}: {
  valor: FilialId | undefined
  aoMudar: (filialId: FilialId) => void
  servePara?: (filial: Filial) => boolean
}) {
  const { escopo } = useEscopoDoAdmin()
  if (!escopo.consolidado) return null
  const opcoes = servePara ? escopo.emEscopo.filter(servePara) : escopo.emEscopo

  return (
    <Field>
      <FieldLabel id="filial-do-cadastro-rotulo">Em qual filial?</FieldLabel>
      <Select value={valor ?? ""} onValueChange={aoMudar}>
        <SelectTrigger aria-labelledby="filial-do-cadastro-rotulo" className="w-full">
          <SelectValue placeholder="Escolha a filial" />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map((filial) => (
            <SelectItem key={filial.id} value={filial.id}>
              {filial.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
