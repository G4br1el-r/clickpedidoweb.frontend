import { differenceInMinutes } from "date-fns"
import type { Pedido } from "../dados/tipos"
import { type Urgencia, urgencia } from "./fila"
import { estaAberto } from "./lote-pedidos"

export function tempoNoStatus(
  pedido: Pedido,
  agora: Date,
): { minutos: number; urgencia: Urgencia } | null {
  if (!estaAberto(pedido)) return null
  const etapa = pedido.historico.findLast((item) => item.status === pedido.status)
  const desde = new Date(etapa?.em ?? pedido.atualizadoEm)
  return {
    minutos: Math.max(0, differenceInMinutes(agora, desde)),
    urgencia: urgencia(pedido, agora),
  }
}
