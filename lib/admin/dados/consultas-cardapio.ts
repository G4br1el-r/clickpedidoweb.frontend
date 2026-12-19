"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { FilialId } from "@/lib/filiais/tipos"
import { reordenar } from "../regras/cardapio"
import { useListaEmEscopo, useResolverFilialDeEscrita } from "./escopo"
import type { Servidor } from "./servidor"
import { servidorDa } from "./servidores"
import type { Categoria, Produto } from "./tipos"

const chaves = {
  produtos: (filialId: FilialId) => ["admin", filialId, "produtos"] as const,
  categorias: (filialId: FilialId) => ["admin", filialId, "categorias"] as const,
}

export function useProdutos({ ativo = true }: { ativo?: boolean } = {}) {
  return useListaEmEscopo({
    chave: chaves.produtos,
    ler: (servidor) => servidor.produtos.listar(),
    ativo,
  })
}

export function useCategorias() {
  return useListaEmEscopo({
    chave: chaves.categorias,
    ler: (servidor) => servidor.categorias.listar(),
  })
}

function useMutacaoNaLista<A, R, T>(
  qual: "produtos" | "categorias",
  acao: (servidor: Servidor, argumentos: A) => Promise<R>,
  previsao: ((lista: T[], argumentos: A) => T[]) | undefined,
  filialId?: FilialId,
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (argumentos: A) => acao(servidorDa(resolver(filialId)), argumentos),
    onMutate: async (argumentos) => {
      const filial = resolver(filialId)
      const chave = chaves[qual](filial.id)
      if (!previsao) return { filialId: filial.id, chave, anterior: undefined }
      await cliente.cancelQueries({ queryKey: chave })
      const anterior = cliente.getQueryData<T[]>(chave)
      if (anterior) cliente.setQueryData(chave, previsao(anterior, argumentos))
      return { filialId: filial.id, chave, anterior }
    },
    onError: (_erro, _argumentos, contexto) => {
      if (contexto?.anterior) cliente.setQueryData(contexto.chave, contexto.anterior)
    },
    onSettled: (_resultado, _erro, _argumentos, contexto) =>
      contexto ? cliente.invalidateQueries({ queryKey: ["admin", contexto.filialId] }) : undefined,
  })
}

const trocar = (lista: Produto[], id: string, mudar: (produto: Produto) => Produto) =>
  lista.map((produto) => (produto.id === id ? mudar(produto) : produto))

export function useAlternarProduto(filialId?: FilialId) {
  return useMutacaoNaLista<
    { id: string; campo: "disponivel" | "ativo" | "destaque" },
    Produto,
    Produto
  >(
    "produtos",
    (servidor, { id, campo }) => servidor.produtos.alternar(id, campo),
    (lista, { id, campo }) =>
      trocar(lista, id, (produto) => ({ ...produto, [campo]: !produto[campo] })),
    filialId,
  )
}

export function useDefinirPreco(filialId?: FilialId) {
  return useMutacaoNaLista<{ id: string; preco: number }, Produto, Produto>(
    "produtos",
    (servidor, { id, preco }) => servidor.produtos.definirPreco(id, preco),
    (lista, { id, preco }) => trocar(lista, id, (produto) => ({ ...produto, preco })),
    filialId,
  )
}

export function useSalvarProduto(filialId?: FilialId) {
  return useMutacaoNaLista<Produto, Produto, Produto>(
    "produtos",
    (servidor, produto) => servidor.produtos.salvar(produto),
    undefined,
    filialId,
  )
}

export function useCopiarProduto(filialId?: FilialId) {
  return useMutacaoNaLista<string, Produto, Produto>(
    "produtos",
    (servidor, id) => servidor.produtos.copiar(id),
    undefined,
    filialId,
  )
}

export function useExcluirProduto(filialId?: FilialId) {
  return useMutacaoNaLista<string, void, Produto>(
    "produtos",
    (servidor, id) => servidor.produtos.excluir(id),
    (lista, id) => lista.filter((produto) => produto.id !== id),
    filialId,
  )
}

export function useReplicarOpcoes(filialId?: FilialId) {
  return useMutacaoNaLista<string, number, Produto>(
    "produtos",
    (servidor, id) => servidor.produtos.replicarOpcoes(id),
    undefined,
    filialId,
  )
}

export function useCriarCategoria(filialId?: FilialId) {
  return useMutacaoNaLista<string, Categoria, Categoria>(
    "categorias",
    (servidor, nome) => servidor.categorias.criar(nome),
    undefined,
    filialId,
  )
}

export function useSalvarCategoria(filialId?: FilialId) {
  return useMutacaoNaLista<Categoria, Categoria, Categoria>(
    "categorias",
    (servidor, categoria) => servidor.categorias.salvar(categoria),
    (lista, categoria) => lista.map((item) => (item.id === categoria.id ? categoria : item)),
    filialId,
  )
}

export function useReordenarCategorias(filialId?: FilialId) {
  return useMutacaoNaLista<{ de: string; para: string }, Categoria[], Categoria>(
    "categorias",
    (servidor, { de, para }) => servidor.categorias.reordenar(de, para),
    (lista, { de, para }) => reordenar(lista, de, para),
    filialId,
  )
}

export function useExcluirCategoria(filialId?: FilialId) {
  return useMutacaoNaLista<string, void, Categoria>(
    "categorias",
    (servidor, id) => servidor.categorias.excluir(id),
    undefined,
    filialId,
  )
}
