"use client"

import { type QueryKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { FilialId } from "@/lib/filiais/tipos"
import { proximoStatus } from "../regras/status"
import { useFilialDeLeitura, useListaEmEscopo, useResolverFilialDeEscrita } from "./escopo"
import type { FiltroPedidos, Servidor, VendaPdv } from "./servidor"
import { servidorDa } from "./servidores"
import type { ConfigLoja, MotivoCancelamento, Pedido, StatusPedido } from "./tipos"

export { reiniciarServidores, servidorDa, servidorDo } from "./servidores"

const SEM_FILIAL = "sem-filial"

export const chaves = {
  tudo: (filialId: FilialId) => ["admin", filialId] as const,
  loja: (filialId: FilialId) => ["admin", filialId, "loja"] as const,
  pedidos: (filialId: FilialId, filtro?: FiltroPedidos) =>
    filtro
      ? (["admin", filialId, "pedidos", filtro] as const)
      : (["admin", filialId, "pedidos"] as const),
  pedido: (filialId: FilialId, id: number) => ["admin", filialId, "pedido", id] as const,
}

export function useLoja(filialId?: FilialId) {
  const filial = useFilialDeLeitura(filialId)
  return useQuery({
    queryKey: chaves.loja(filial?.id ?? SEM_FILIAL),
    queryFn: () => servidorDa(filial as NonNullable<typeof filial>).loja(),
    enabled: filial !== null,
  })
}

export function useLojasEmEscopo() {
  return useListaEmEscopo({
    chave: (filialId) => [...chaves.loja(filialId), "lista"],
    ler: async (servidor) => [await servidor.loja()],
  })
}

export function usePedidos(
  filtro?: FiltroPedidos,
  { ativo = true, atualizarACada }: { ativo?: boolean; atualizarACada?: number } = {},
) {
  return useListaEmEscopo({
    chave: (filialId) => chaves.pedidos(filialId, filtro),
    ler: (servidor) => servidor.pedidos.listar(filtro),
    ativo,
    ...(atualizarACada ? { atualizarACada } : {}),
  })
}

export function usePedido(id: number | null, filialId?: FilialId) {
  const filial = useFilialDeLeitura(filialId)
  return useQuery({
    queryKey: chaves.pedido(filial?.id ?? SEM_FILIAL, id ?? 0),
    queryFn: async () =>
      (await servidorDa(filial as NonNullable<typeof filial>).pedidos.buscar(id ?? 0)) ?? null,
    enabled: id !== null && filial !== null,
  })
}

type AlvoDoPedido = number | { id: number; filialId?: FilialId }

const idDoAlvo = (alvo: AlvoDoPedido) => (typeof alvo === "number" ? alvo : alvo.id)
const filialDoAlvo = (alvo: AlvoDoPedido) => (typeof alvo === "number" ? undefined : alvo.filialId)

function useMutacaoDePedido<A extends AlvoDoPedido>(
  acao: (servidor: Servidor, argumentos: A) => Promise<Pedido>,
  previsao: (pedido: Pedido, argumentos: A) => Pedido,
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: (argumentos: A) => acao(servidorDa(resolver(filialDoAlvo(argumentos))), argumentos),
    onMutate: async (argumentos) => {
      const filial = resolver(filialDoAlvo(argumentos))
      const id = idDoAlvo(argumentos)
      const chave = chaves.pedidos(filial.id)
      await cliente.cancelQueries({ queryKey: chave })
      const chaveDoPedido = chaves.pedido(filial.id, id)
      await cliente.cancelQueries({ queryKey: chaveDoPedido })
      const anteriores = cliente.getQueriesData<Pedido[] | Pedido | null>({ queryKey: chave })
      const pedidoAnterior = cliente.getQueryData<Pedido | null>(chaveDoPedido)
      cliente.setQueriesData<Pedido[]>({ queryKey: chave }, (lista) =>
        lista?.map((pedido) => (pedido.id === id ? previsao(pedido, argumentos) : pedido)),
      )
      if (pedidoAnterior) cliente.setQueryData(chaveDoPedido, previsao(pedidoAnterior, argumentos))
      return {
        filialId: filial.id,
        anteriores: [...anteriores, [chaveDoPedido, pedidoAnterior] as const],
      }
    },
    onError: (_erro, _argumentos, contexto) => {
      for (const [chaveDaLista, valor] of contexto?.anteriores ?? []) {
        cliente.setQueryData(chaveDaLista as QueryKey, valor)
      }
    },
    onSuccess: (pedido, _argumentos, contexto) =>
      cliente.setQueryData(chaves.pedido(contexto?.filialId ?? SEM_FILIAL, pedido.id), pedido),
    onSettled: (_pedido, _erro, _argumentos, contexto) =>
      contexto
        ? cliente.invalidateQueries({ queryKey: chaves.pedidos(contexto.filialId) })
        : undefined,
  })
}

type MudancaDeEtapa = { id: number; de: StatusPedido; filialId?: FilialId }

export function useAvancarPedido() {
  return useMutacaoDePedido<MudancaDeEtapa>(
    (servidor, { id, de }) => servidor.pedidos.avancar(id, de),
    (pedido, { de }) => {
      const proximo = pedido.status === de && proximoStatus(pedido.tipo, pedido.status)
      return proximo ? { ...pedido, status: proximo } : pedido
    },
  )
}

export function useCancelarPedido() {
  return useMutacaoDePedido<MudancaDeEtapa & { motivo?: MotivoCancelamento }>(
    (servidor, { id, de, motivo }) => servidor.pedidos.cancelar(id, de, motivo),
    (pedido, { de, motivo }) =>
      pedido.status === "concluido" || pedido.status !== de
        ? pedido
        : { ...pedido, status: "cancelado", ...(motivo ? { motivoCancelamento: motivo } : {}) },
  )
}

export function useMarcarPago() {
  return useMutacaoDePedido<AlvoDoPedido>(
    (servidor, alvo) => servidor.pedidos.marcarPago(idDoAlvo(alvo)),
    (pedido) => ({ ...pedido, situacaoPagamento: "pago" }),
  )
}

export function useAtribuirMotoboy() {
  return useMutacaoDePedido<{ id: number; motoboyId: string; filialId?: FilialId }>(
    (servidor, { id, motoboyId }) => servidor.pedidos.atribuirMotoboy(id, motoboyId),
    (pedido, { motoboyId }) => ({ ...pedido, motoboyId }),
  )
}

export function useMotoboys() {
  return useListaEmEscopo({
    chave: (filialId) => ["admin", filialId, "motoboys"],
    ler: (servidor) => servidor.motoboys.listar(),
  })
}

export const STATUS_DA_FILA: StatusPedido[] = [
  "aguardando-pagamento",
  "recebido",
  "em-preparo",
  "pronto",
  "saiu-para-entrega",
]

const INTERVALO_DA_FILA_EM_MS = 5_000
const INTERVALO_DA_COZINHA_EM_MS = 4_000

export function useFila() {
  return usePedidos({ status: STATUS_DA_FILA }, { atualizarACada: INTERVALO_DA_FILA_EM_MS })
}

export function useCozinha(intervalo = INTERVALO_DA_COZINHA_EM_MS) {
  return usePedidos({ status: ["recebido", "em-preparo", "pronto"] }, { atualizarACada: intervalo })
}

function useMudancaNaLoja(
  acao: (servidor: Servidor, valor: boolean) => Promise<ConfigLoja>,
  filialId?: FilialId,
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (valor: boolean) => acao(servidorDa(resolver(filialId)), valor),
    onSuccess: (loja) => cliente.setQueryData(chaves.loja(resolver(filialId).id), loja),
  })
}

export function useDefinirAberta(filialId?: FilialId) {
  return useMudancaNaLoja((servidor, aberta) => servidor.definirAberta(aberta), filialId)
}

export function useDefinirEntrega(filialId?: FilialId) {
  return useMudancaNaLoja((servidor, entrega) => servidor.definirEntrega(entrega), filialId)
}

export function useSimularPedido(filialId?: FilialId) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () => servidorDa(resolver(filialId)).pedidos.simular(),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chaves.pedidos(resolver(filialId).id) }),
  })
}

export function useUltimasVendas(filialId?: FilialId) {
  const filial = useFilialDeLeitura(filialId)
  return useQuery({
    queryKey: ["admin", filial?.id ?? SEM_FILIAL, "pdv", "ultimas"],
    queryFn: () => servidorDa(filial as NonNullable<typeof filial>).pdv.ultimasVendas(),
    enabled: filial !== null,
  })
}

export function useFinalizarVenda(filialId?: FilialId) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (venda: VendaPdv) => servidorDa(resolver(filialId)).pdv.finalizar(venda),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chaves.tudo(resolver(filialId).id) }),
  })
}

export function useRegistrarPesagem() {
  return useMutacaoDePedido<{ id: number; pesos: Record<string, number>; filialId?: FilialId }>(
    (servidor, { id, pesos }) => servidor.pedidos.registrarPesagem(id, pesos),
    (pedido) => pedido,
  )
}
