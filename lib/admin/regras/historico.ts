import { differenceInMinutes, format, isSameDay } from "date-fns"
import type { Pedido, StatusPedido } from "../dados/tipos"
import { rotuloStatus } from "./status"

/** Anota a etapa atual do pedido no histórico, se ela ainda não for a última anotada. */
export function comEtapa(pedido: Pedido, em: string): Pedido {
  if (pedido.historico.at(-1)?.status === pedido.status) return pedido
  return { ...pedido, historico: [...pedido.historico, { status: pedido.status, em }] }
}

export type EtapaDaLinhaDoTempo = {
  status: StatusPedido
  rotulo: string
  quando: string
  minutosDepois: number | null
}

export function linhaDoTempo(pedido: Pedido): EtapaDaLinhaDoTempo[] {
  const inicio = new Date(pedido.criadoEm)
  return pedido.historico.map((etapa, indice) => {
    const em = new Date(etapa.em)
    const anterior = pedido.historico[indice - 1]
    return {
      status: etapa.status,
      rotulo: rotuloStatus(pedido.tipo, etapa.status),
      quando: format(em, isSameDay(em, inicio) ? "HH:mm" : "dd/MM HH:mm"),
      minutosDepois: anterior ? differenceInMinutes(em, new Date(anterior.em)) : null,
    }
  })
}
