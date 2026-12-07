import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import type { Pedido } from "../../dados/tipos"

const MS_POR_SEGUNDO = 1000
const SEGUNDOS_POR_MINUTO = 60
const SEGUNDOS_DE_AGORA = 5

export function textoAtualizadoHa(agoraMs: number, atualizadoEmMs: number | null): string | null {
  if (atualizadoEmMs === null) return null
  const segundos = Math.max(0, Math.floor((agoraMs - atualizadoEmMs) / MS_POR_SEGUNDO))
  if (segundos < SEGUNDOS_DE_AGORA) return "Atualizado agora"
  if (segundos < SEGUNDOS_POR_MINUTO) return `Atualizado há ${segundos} s`
  return `Atualizado há ${Math.floor(segundos / SEGUNDOS_POR_MINUTO)} min`
}

export const chaveDoPedido = (pedido: Pedido) => chaveDaLinha(pedido)

export function pedidosNovos(vistos: ReadonlySet<string> | null, pedidos: Pedido[]): Pedido[] {
  if (!vistos) return []
  return pedidos.filter((pedido) => !vistos.has(chaveDoPedido(pedido)))
}
