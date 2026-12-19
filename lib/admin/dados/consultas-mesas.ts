"use client"

import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query"
import type { FilialId } from "@/lib/filiais/tipos"
import type { ItemEscolhido } from "../regras/comandas"
import { chaves } from "./consultas"
import { useListaEmEscopo, useResolverFilialDeEscrita } from "./escopo"
import type { LancamentoMesa, PagamentoMesa, Servidor } from "./servidor"
import { servidorDa } from "./servidores"
import type { Pedido } from "./tipos"

const INTERVALO_DAS_MESAS_EM_MS = 10_000

export function useMesas(
  intervalo = INTERVALO_DAS_MESAS_EM_MS,
  { ativo = true }: { ativo?: boolean } = {},
) {
  return useListaEmEscopo({
    chave: (filialId) => ["admin", filialId, "mesas"],
    ler: (servidor) => servidor.mesas.listar(),
    atualizarACada: intervalo,
    ativo,
  })
}

function useMudancaNasMesas<A, R>(
  acao: (servidor: Servidor, argumentos: A) => Promise<R>,
  {
    previsao,
    aoSucesso,
    filialId,
  }: {
    previsao?: {
      pedidoId: (argumentos: A) => number
      mudar: (pedido: Pedido, argumentos: A) => Pedido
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
      const chave = chaves.pedido(filial.id, previsao.pedidoId(argumentos))
      await cliente.cancelQueries({ queryKey: chave })
      const anterior = cliente.getQueryData<Pedido | null>(chave)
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

const guardarComanda = (cliente: QueryClient, filialId: FilialId, comanda: Pedido) =>
  cliente.setQueryData(chaves.pedido(filialId, comanda.id), comanda)

const CENTAVOS_POR_REAL = 100

const totalDe = (itens: Pedido["itens"]) =>
  Math.round(itens.reduce((soma, item) => soma + item.total, 0) * CENTAVOS_POR_REAL) /
  CENTAVOS_POR_REAL

export function useCriarMesa(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, mesa: { numero: number; nome?: string }) => servidor.mesas.criar(mesa),
    { filialId },
  )
}

export function useExcluirMesa(filialId?: FilialId) {
  return useMudancaNasMesas((servidor, id: string) => servidor.mesas.excluir(id), { filialId })
}

export function useLancarNaMesa(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, lancamento: LancamentoMesa) => servidor.mesas.lancar(lancamento),
    { aoSucesso: guardarComanda, filialId },
  )
}

export function useAlterarQuantidade(filialId?: FilialId) {
  return useMudancaNasMesas(
    (
      servidor,
      { pedidoId, itemId, quantidade }: { pedidoId: number; itemId: string; quantidade: number },
    ) => servidor.mesas.alterarQuantidade(pedidoId, itemId, quantidade),
    {
      previsao: {
        pedidoId: ({ pedidoId }) => pedidoId,
        mudar: (pedido, { itemId, quantidade }) => {
          const itens = pedido.itens.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  quantidade,
                  total:
                    Math.round(item.precoUnitario * quantidade * CENTAVOS_POR_REAL) /
                    CENTAVOS_POR_REAL,
                }
              : item,
          )
          return { ...pedido, itens, subtotal: totalDe(itens), total: totalDe(itens) }
        },
      },
      aoSucesso: guardarComanda,
      filialId,
    },
  )
}

export function useRemoverItem(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, { pedidoId, itemId }: { pedidoId: number; itemId: string }) =>
      servidor.mesas.removerItem(pedidoId, itemId),
    {
      previsao: {
        pedidoId: ({ pedidoId }) => pedidoId,
        mudar: (pedido, { itemId }) => {
          const itens = pedido.itens.filter((item) => item.id !== itemId)
          return { ...pedido, itens, subtotal: totalDe(itens), total: totalDe(itens) }
        },
      },
      aoSucesso: guardarComanda,
      filialId,
    },
  )
}

export function useFecharConta(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, { pedidoId, pagamento }: { pedidoId: number; pagamento: PagamentoMesa }) =>
      servidor.mesas.fecharConta(pedidoId, pagamento),
    { aoSucesso: guardarComanda, filialId },
  )
}

export function useLiberarMesa(filialId?: FilialId) {
  return useMudancaNasMesas((servidor, mesaId: string) => servidor.mesas.liberar(mesaId), {
    filialId,
  })
}

export function useJuntarMesas(filialId?: FilialId) {
  return useMudancaNasMesas((servidor, mesaIds: string[]) => servidor.mesas.juntar(mesaIds), {
    filialId,
  })
}

export function useSepararMesas(filialId?: FilialId) {
  return useMudancaNasMesas((servidor, grupoId: string) => servidor.mesas.separar(grupoId), {
    filialId,
  })
}

export function useRenomearComanda(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, { pedidoId, nome }: { pedidoId: number; nome: string }) =>
      servidor.mesas.renomearComanda(pedidoId, nome),
    { aoSucesso: guardarComanda, filialId },
  )
}

export function useJuntarComandas(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, { pedidoIds, nome }: { pedidoIds: number[]; nome?: string }) =>
      servidor.mesas.juntarComandas(pedidoIds, nome),
    { aoSucesso: guardarComanda, filialId },
  )
}

export function useDividirComanda(filialId?: FilialId) {
  return useMudancaNasMesas(
    (
      servidor,
      {
        pedidoId,
        escolhidos,
        nome,
      }: { pedidoId: number; escolhidos: ItemEscolhido[]; nome?: string },
    ) => servidor.mesas.dividirComanda(pedidoId, escolhidos, nome),
    {
      aoSucesso: (cliente, filial, { origem, nova }) => {
        guardarComanda(cliente, filial, origem)
        guardarComanda(cliente, filial, nova)
      },
      filialId,
    },
  )
}

export function useAbrirComanda(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, { mesaId, nome }: { mesaId: string; nome?: string }) =>
      servidor.mesas.abrirComanda(mesaId, nome),
    { aoSucesso: guardarComanda, filialId },
  )
}

export function useDescartarComanda(filialId?: FilialId) {
  return useMudancaNasMesas(
    (servidor, pedidoId: number) => servidor.mesas.descartarComanda(pedidoId),
    { aoSucesso: guardarComanda, filialId },
  )
}
