"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { FilialId } from "@/lib/filiais/tipos"
import { useFilialDeLeitura, useResolverFilialDeEscrita } from "./escopo"
import type { Servidor } from "./servidor"
import { servidorDa } from "./servidores"

const SEM_FILIAL = "sem-filial"

export function useMovimentos(produtoId: string | null, filialId?: FilialId) {
  const filial = useFilialDeLeitura(filialId)
  return useQuery({
    queryKey: ["admin", filial?.id ?? SEM_FILIAL, "estoque", "movimentos", produtoId],
    queryFn: () =>
      servidorDa(filial as NonNullable<typeof filial>).estoque.movimentos(produtoId ?? undefined),
    enabled: produtoId !== null && filial !== null,
  })
}

type ApiEstoque = Servidor["estoque"]

function useMudancaNoEstoque<A>(
  acao: (estoque: ApiEstoque, argumentos: A) => Promise<unknown>,
  filialId?: FilialId,
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (argumentos: A) => acao(servidorDa(resolver(filialId)).estoque, argumentos),
    onMutate: () => ({ filialId: resolver(filialId).id }),
    onSettled: (_resultado, _erro, _argumentos, contexto) =>
      contexto ? cliente.invalidateQueries({ queryKey: ["admin", contexto.filialId] }) : undefined,
  })
}

export const useEntradaEstoque = (filialId?: FilialId) =>
  useMudancaNoEstoque(
    (estoque, { id, ...dados }: { id: string } & Parameters<ApiEstoque["entrada"]>[1]) =>
      estoque.entrada(id, dados),
    filialId,
  )

export const useSaidaEstoque = (filialId?: FilialId) =>
  useMudancaNoEstoque(
    (estoque, { id, ...dados }: { id: string } & Parameters<ApiEstoque["saida"]>[1]) =>
      estoque.saida(id, dados),
    filialId,
  )

export const useContagemEstoque = (filialId?: FilialId) =>
  useMudancaNoEstoque(
    (estoque, { id, ...dados }: { id: string } & Parameters<ApiEstoque["contagem"]>[1]) =>
      estoque.contagem(id, dados),
    filialId,
  )

export const useConfigurarEstoque = (filialId?: FilialId) =>
  useMudancaNoEstoque(
    (estoque, { id, ...dados }: { id: string } & Parameters<ApiEstoque["configurar"]>[1]) =>
      estoque.configurar(id, dados),
    filialId,
  )
