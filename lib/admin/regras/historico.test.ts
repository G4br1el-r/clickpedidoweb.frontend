import { describe, expect, test } from "vitest"
import { comEtapa, linhaDoTempo } from "./historico"
import { pedidoDeTeste } from "./pedidos-de-teste"

const CRIADO = new Date(2026, 10, 13, 19, 0)

describe("comEtapa", () => {
  test("pedido sem histórico ganha a etapa em que está, na hora dada", () => {
    const pedido = pedidoDeTeste(1, CRIADO, 30, { status: "recebido", historico: [] })

    expect(comEtapa(pedido, "2026-11-13T22:00:00.000Z").historico).toEqual([
      { status: "recebido", em: "2026-11-13T22:00:00.000Z" },
    ])
  })

  test("a etapa nova entra no fim; a mesma etapa de novo não se repete", () => {
    const pedido = pedidoDeTeste(1, CRIADO, 30, {
      status: "em-preparo",
      historico: [{ status: "recebido", em: "2026-11-13T22:00:00.000Z" }],
    })

    const avancado = comEtapa(pedido, "2026-11-13T22:05:00.000Z")
    expect(avancado.historico).toEqual([
      { status: "recebido", em: "2026-11-13T22:00:00.000Z" },
      { status: "em-preparo", em: "2026-11-13T22:05:00.000Z" },
    ])
    expect(comEtapa(avancado, "2026-11-13T22:09:00.000Z")).toBe(avancado)
  })
})

describe("linhaDoTempo", () => {
  const em = (dia: number, hora: number, minuto: number) =>
    new Date(2026, 10, dia, hora, minuto).toISOString()

  test("cada etapa traz o rótulo do canal, a hora e quantos minutos depois da anterior", () => {
    const pedido = pedidoDeTeste(9, new Date(2026, 10, 13, 20, 16), 30, {
      tipo: "entrega",
      status: "concluido",
      historico: [
        { status: "recebido", em: em(13, 20, 16) },
        { status: "em-preparo", em: em(13, 20, 20) },
        { status: "concluido", em: em(13, 21, 5) },
      ],
    })
    expect(linhaDoTempo(pedido)).toEqual([
      { status: "recebido", rotulo: "Novo", quando: "20:16", minutosDepois: null },
      { status: "em-preparo", rotulo: "Em preparo", quando: "20:20", minutosDepois: 4 },
      { status: "concluido", rotulo: "Entregue", quando: "21:05", minutosDepois: 45 },
    ])
  })

  test("a etapa de outro dia leva a data junto da hora", () => {
    const pedido = pedidoDeTeste(9, new Date(2026, 10, 13, 23, 50), 30, {
      historico: [
        { status: "recebido", em: em(13, 23, 50) },
        { status: "concluido", em: em(14, 0, 10) },
      ],
    })
    expect(linhaDoTempo(pedido).map((etapa) => etapa.quando)).toEqual(["23:50", "14/11 00:10"])
  })
})
