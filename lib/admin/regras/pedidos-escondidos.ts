import type { Pedido } from "../dados/tipos"
import { type FiltrosLista, filtrarPedidos } from "./filtro-pedidos"

export type FiltroQueEsconde = { chave: keyof FiltrosLista; quantos: number }

const ativo = (valor: FiltrosLista[keyof FiltrosLista]) =>
  Array.isArray(valor) ? valor.length > 0 : Boolean(valor?.trim())

export function pedidosEscondidos(
  pedidos: Pedido[],
  filtros: FiltrosLista,
): { total: number; filtros: FiltroQueEsconde[] } {
  const chaves = (Object.keys(filtros) as (keyof FiltrosLista)[]).filter((chave) =>
    ativo(filtros[chave]),
  )
  const soltando = chaves
    .map((chave) => ({
      chave,
      quantos: filtrarPedidos(pedidos, { ...filtros, [chave]: undefined }).length,
    }))
    .filter(({ quantos }) => quantos > 0)
    .sort((a, b) => b.quantos - a.quantos)
  return { total: pedidos.length, filtros: soltando }
}
