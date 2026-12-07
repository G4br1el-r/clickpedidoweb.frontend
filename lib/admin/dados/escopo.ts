"use client"

import { type QueryKey, type UseQueryResult, useQueries } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import { filiaisPermitidas } from "@/lib/acesso/vinculo"
import { escopoDe, filialDeEscrita, filialDeLeitura } from "@/lib/filiais/escopo"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { filiaisDaLoja, segmentoEfetivo } from "@/lib/filiais/segmentos"
import type { ComFilial, Filial, FilialId } from "@/lib/filiais/tipos"
import { useUsuarioDoAdmin } from "../acesso"
import { useFilialAtual } from "../filial-atual"
import { useSegmentoAtual } from "../segmento-atual"
import { buscarSegmento, type SegmentoPainelId } from "../segmentos-painel"
import type { Servidor } from "./servidor"
import { servidorDa } from "./servidores"

const PRIMEIRA_ORDEM = 1

function matrizSintetica(lojaId: SegmentoPainelId): Filial {
  return {
    id: lojaId,
    lojaId,
    nome: buscarSegmento(lojaId).loja,
    modo: "variacao",
    segmento: lojaId,
    ativa: true,
    ordem: PRIMEIRA_ORDEM,
    endereco: "",
    telefone: "",
    produtosOcultos: [],
  }
}

export function useEscopoDoAdmin() {
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const cadastradas = useRegistroDeFiliais((estado) => estado.filiais)
  const escolha = useFilialAtual((estado) => estado.escolha)
  const usuario = useUsuarioDoAdmin()

  return useMemo(() => {
    const daLoja = filiaisDaLoja(cadastradas, lojaId)
    const permitidas = usuario ? filiaisPermitidas(usuario, daLoja) : daLoja
    const filiais = daLoja.length > 0 ? permitidas : [matrizSintetica(lojaId)]
    const escopo = escopoDe(escolha, filiais)
    return { lojaId, filiais, escopo, segmento: segmentoEfetivo(escopo, lojaId) }
  }, [cadastradas, lojaId, escolha, usuario])
}

export type ResultadoEmEscopo<T> = {
  data: T[] | undefined
  isPending: boolean
  isFetching: boolean
  isError: boolean
  isSuccess: boolean
  error: Error | null
  dataUpdatedAt: number | null
  refetch: () => void
}

type OpcoesDaLista<T> = {
  chave: (filialId: FilialId) => QueryKey
  ler: (servidor: Servidor, filial: Filial) => Promise<T[]>
  ativo?: boolean
  atualizarACada?: number
}

export function useListaEmEscopo<T extends object>({
  chave,
  ler,
  ativo = true,
  atualizarACada,
}: OpcoesDaLista<T>): ResultadoEmEscopo<ComFilial<T>> {
  const { escopo } = useEscopoDoAdmin()
  const filiais = escopo.emEscopo

  const combinar = useCallback(
    (resultados: UseQueryResult<T[]>[]): ResultadoEmEscopo<ComFilial<T>> => {
      const comErro = resultados.find((resultado) => resultado.isError)
      const pronto = resultados.every((resultado) => resultado.data !== undefined)
      return {
        data: pronto
          ? resultados.flatMap((resultado, indice) =>
              (resultado.data ?? []).map((item) => ({ ...item, filialId: filiais[indice].id })),
            )
          : undefined,
        isPending: resultados.some((resultado) => resultado.isPending),
        isFetching: resultados.some((resultado) => resultado.isFetching),
        isError: Boolean(comErro),
        isSuccess: resultados.every((resultado) => resultado.isSuccess),
        error: comErro?.error ?? null,
        dataUpdatedAt: pronto
          ? Math.min(...resultados.map((resultado) => resultado.dataUpdatedAt))
          : null,
        refetch: () => {
          for (const resultado of resultados) void resultado.refetch()
        },
      }
    },
    [filiais],
  )

  return useQueries({
    queries: filiais.map((filial) => ({
      queryKey: chave(filial.id),
      queryFn: () => ler(servidorDa(filial), filial),
      enabled: ativo,
      ...(atualizarACada ? { refetchInterval: atualizarACada, refetchOnWindowFocus: true } : {}),
      placeholderData: (anterior: T[] | undefined, consultaAnterior?: { queryKey: QueryKey }) =>
        consultaAnterior?.queryKey[1] === filial.id ? anterior : undefined,
    })),
    combine: combinar,
  })
}

export function useFilialDeLeitura(pedida?: FilialId): Filial | null {
  const { escopo } = useEscopoDoAdmin()
  return filialDeLeitura(escopo, pedida)
}

export function useResolverFilialDeEscrita() {
  const { escopo } = useEscopoDoAdmin()
  return useCallback((pedida?: FilialId) => filialDeEscrita(escopo, pedida), [escopo])
}
