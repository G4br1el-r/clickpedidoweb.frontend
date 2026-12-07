import { format, parseISO } from "date-fns"
import { rotuloDoDia } from "./agendar"
import {
  etaDaEntrega,
  etapasDoPedido,
  horario,
  horariosDasEtapas,
  previsaoDoPedido,
  type SituacaoPedido,
  situacaoDoPedido,
} from "./pedido"
import type { Pedido } from "./sacola"
import type { SegmentoId } from "./segmentos"

export type Prazo = { rotulo: string; valor: string }

export const textoDoEta = (minutos: number) => `Chega em ~${minutos} min`

const HORA_MARCADA = "HH:mm"

export function horarioMarcado(inicio: string, agora: number) {
  const dia = parseISO(inicio)
  return `${rotuloDoDia(dia, new Date(agora))} às ${format(dia, HORA_MARCADA)}`
}

export function prazoDoAcompanhamento(
  pedido: Pedido,
  situacao: SituacaoPedido,
  agora: number = situacao.criadoEm,
): Prazo {
  const { concluido, momentos } = situacao
  if (concluido) {
    const horarios = horariosDasEtapas(pedido.tipo, momentos)
    return {
      rotulo: pedido.tipo === "retirada" ? "Retirado às" : "Entregue às",
      valor: horario(horarios[horarios.length - 1]),
    }
  }
  if (pedido.agendamento) {
    return { rotulo: "Seu horário", valor: horarioMarcado(pedido.agendamento.inicio, agora) }
  }
  return { rotulo: "Previsão", valor: previsaoDoPedido(pedido.tipo, momentos[0]) }
}

export function previaDoAcompanhamento(pedido: Pedido, agora: number, segmento: SegmentoId) {
  const situacao = situacaoDoPedido(pedido, agora)
  const etapas = etapasDoPedido(pedido.tipo, segmento, Boolean(pedido.agendamento))
  const estado = situacao.pago ? etapas[situacao.atual].titulo : "Aguardando o pagamento"
  const eta = etaDaEntrega(pedido.tipo, situacao, agora)
  const prazo = prazoDoAcompanhamento(pedido, situacao, agora)
  const detalhe = eta !== null ? textoDoEta(eta) : `${prazo.rotulo} ${prazo.valor}`
  return { estado, detalhe }
}
