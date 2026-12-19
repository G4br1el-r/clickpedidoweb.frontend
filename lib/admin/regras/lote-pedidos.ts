import type { Motoboy, Pedido } from "../dados/tipos"
import { proximoStatus } from "./status"

/**
 * Separa os pedidos marcados entre os que podem avançar uma etapa e os que não podem
 * (concluído, cancelado, aguardando pagamento, mesa pronta). Quem não avança fica como está.
 */
export function divisaoDoLote(pedidos: Pedido[]) {
  const avancaveis: Pedido[] = []
  const parados: Pedido[] = []
  for (const pedido of pedidos) {
    ;(proximoStatus(pedido.tipo, pedido.status) ? avancaveis : parados).push(pedido)
  }
  return { avancaveis, parados }
}

export function textoDoLote(quantidade: number) {
  return quantidade === 1 ? "1 pedido selecionado" : `${quantidade} pedidos selecionados`
}

/** Marca ou desmarca um pedido, sem mexer no conjunto de origem. */
export function alternarSelecao<T extends string | number>(selecionados: ReadonlySet<T>, id: T) {
  const novo = new Set(selecionados)
  if (novo.has(id)) novo.delete(id)
  else novo.add(id)
  return novo
}

const ENCERRADOS: readonly Pedido["status"][] = ["concluido", "cancelado"]

export const estaAberto = (pedido: Pedido) => !ENCERRADOS.includes(pedido.status)

export function cancelaveisDoLote(pedidos: Pedido[]) {
  return pedidos.filter(estaAberto)
}

export function entregasDoLote(pedidos: Pedido[]) {
  return cancelaveisDoLote(pedidos).filter((pedido) => pedido.tipo === "entrega")
}

export function motoboysDoLote(entregas: Pedido[], motoboys: Motoboy[]) {
  const filiais = new Set(entregas.map((pedido) => pedido.filialId))
  if (filiais.size > 1) return []
  const [filial] = filiais
  return motoboys.filter(
    (motoboy) =>
      motoboy.ativo &&
      (filial === undefined || motoboy.filialId === undefined || motoboy.filialId === filial),
  )
}
