"use client"

import { type QueryClient, type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query"
import type { FilialId } from "@/lib/filiais/tipos"
import { chaves } from "./consultas"
import { useListaEmEscopo, useResolverFilialDeEscrita } from "./escopo"
import type { Servidor } from "./servidor"
import { servidorDa } from "./servidores"
import type { Bairro, ConfigLoja, Motoboy } from "./tipos"

export function useBairros() {
  return useListaEmEscopo({
    chave: (filialId) => [...chaves.tudo(filialId), "bairros"],
    ler: (servidor) => servidor.bairros.listar(),
  })
}

function useCadastro<A, R, T = unknown>(
  acao: (servidor: Servidor, argumentos: A) => Promise<R>,
  {
    previsao,
    aoSucesso,
    filialId,
  }: {
    previsao?: {
      lista: (filialId: FilialId) => QueryKey
      mudar: (lista: T[], argumentos: A) => T[]
    }
    aoSucesso?: (cliente: QueryClient, filialId: FilialId, resultado: R) => void
    filialId?: FilialId
  } = {},
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (argumentos: A) => acao(servidorDa(resolver(filialId)), argumentos),
    onMutate: async (argumentos) => {
      const filial = resolver(filialId)
      if (!previsao) return { filialId: filial.id, chave: undefined, anterior: undefined }
      const chave = previsao.lista(filial.id)
      await cliente.cancelQueries({ queryKey: chave })
      const anterior = cliente.getQueryData<T[]>(chave)
      if (anterior) cliente.setQueryData(chave, previsao.mudar(anterior, argumentos))
      return { filialId: filial.id, chave, anterior }
    },
    onError: (_erro, _argumentos, contexto) => {
      if (contexto?.chave && contexto.anterior) {
        cliente.setQueryData(contexto.chave, contexto.anterior)
      }
    },
    onSuccess: (resultado, _argumentos, contexto) =>
      contexto ? aoSucesso?.(cliente, contexto.filialId, resultado) : undefined,
    onSettled: (_resultado, _erro, _argumentos, contexto) =>
      contexto
        ? cliente.invalidateQueries({ queryKey: chaves.tudo(contexto.filialId) })
        : undefined,
  })
}

const guardarLoja = (cliente: QueryClient, filialId: FilialId, loja: ConfigLoja) =>
  cliente.setQueryData(chaves.loja(filialId), loja)

const listaDeMotoboys = (filialId: FilialId) => ["admin", filialId, "motoboys"] as const

export const useSalvarMotoboy = (filialId?: FilialId) =>
  useCadastro(
    (servidor, motoboy: Omit<Motoboy, "id"> & { id?: string }) => servidor.motoboys.salvar(motoboy),
    {
      filialId,
    },
  )
export const useAlternarMotoboy = (filialId?: FilialId) =>
  useCadastro<string, Motoboy, Motoboy>((servidor, id) => servidor.motoboys.alternar(id), {
    previsao: {
      lista: listaDeMotoboys,
      mudar: (lista, id) =>
        lista.map((motoboy) =>
          motoboy.id === id ? { ...motoboy, ativo: !motoboy.ativo } : motoboy,
        ),
    },
    filialId,
  })
export const useExcluirMotoboy = (filialId?: FilialId) =>
  useCadastro((servidor, id: string) => servidor.motoboys.excluir(id), { filialId })

export const useSalvarBairro = (filialId?: FilialId) =>
  useCadastro(
    (servidor, bairro: Omit<Bairro, "id"> & { id?: string }) => servidor.bairros.salvar(bairro),
    {
      filialId,
    },
  )
export const useMudarBairros = (filialId?: FilialId) =>
  useCadastro(
    (servidor, { ids, mudanca }: { ids: string[]; mudanca: { taxa?: number; ativo?: boolean } }) =>
      servidor.bairros.mudarVarios(ids, mudanca),
    { filialId },
  )
export const useExcluirBairro = (filialId?: FilialId) =>
  useCadastro((servidor, id: string) => servidor.bairros.excluir(id), { filialId })

export const useSalvarLoja = (filialId?: FilialId) =>
  useCadastro((servidor, loja: ConfigLoja) => servidor.salvarLoja(loja), {
    aoSucesso: guardarLoja,
    filialId,
  })
export const useConectarPagamento = (filialId?: FilialId) =>
  useCadastro((servidor, conectado: boolean) => servidor.conectarPagamentoOnline(conectado), {
    aoSucesso: guardarLoja,
    filialId,
  })
export const useMarcarImpresso = (filialId?: FilialId) =>
  useCadastro((servidor, id: number) => servidor.pedidos.marcarImpresso(id), { filialId })
