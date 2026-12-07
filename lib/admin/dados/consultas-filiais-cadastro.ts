"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { Filial } from "@/lib/filiais/tipos"
import type { SegmentoPainelId } from "../segmentos-painel"
import { type DadosDaFilial, gravarFilial } from "./filiais"

export function useSalvarFilial(lojaId: SegmentoPainelId, existente?: Filial) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (dados: DadosDaFilial) => gravarFilial(lojaId, dados, existente),
    onSuccess: (filial) => cliente.invalidateQueries({ queryKey: ["admin", filial.id] }),
  })
}
