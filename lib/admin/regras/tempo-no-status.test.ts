import { describe, expect, test } from "vitest"
import { pedidoDeTeste } from "./pedidos-de-teste"
import { tempoNoStatus } from "./tempo-no-status"

const AGORA = new Date(2026, 10, 13, 20, 30)
const em = (hora: number, minuto: number) => new Date(2026, 10, 13, hora, minuto).toISOString()

describe("tempoNoStatus", () => {
  test("conta os minutos desde que o pedido entrou na etapa atual", () => {
    const pedido = pedidoDeTeste(1, new Date(2026, 10, 13, 20, 10), 30, {
      status: "em-preparo",
      historico: [
        { status: "recebido", em: em(20, 10) },
        { status: "em-preparo", em: em(20, 18) },
      ],
    })
    expect(tempoNoStatus(pedido, AGORA)).toEqual({ minutos: 12, urgencia: "normal" })
  })

  test("a urgência segue a da fila, contada desde a criação do pedido", () => {
    const pedido = pedidoDeTeste(1, new Date(2026, 10, 13, 19, 45), 30, {
      status: "pronto",
      historico: [
        { status: "recebido", em: em(19, 45) },
        { status: "pronto", em: em(20, 25) },
      ],
    })
    expect(tempoNoStatus(pedido, AGORA)).toEqual({ minutos: 5, urgencia: "atrasado" })
  })

  test("sem a etapa atual no histórico, conta desde a última atualização", () => {
    const pedido = pedidoDeTeste(1, new Date(2026, 10, 13, 20, 0), 30, {
      status: "recebido",
      historico: [],
      atualizadoEm: em(20, 20),
    })
    expect(tempoNoStatus(pedido, AGORA)?.minutos).toBe(10)
  })

  test("pedido encerrado não tem tempo correndo", () => {
    expect(tempoNoStatus(pedidoDeTeste(1, AGORA, 30, { status: "concluido" }), AGORA)).toBeNull()
    expect(tempoNoStatus(pedidoDeTeste(1, AGORA, 30, { status: "cancelado" }), AGORA)).toBeNull()
  })
})
