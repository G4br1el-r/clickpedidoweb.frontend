import { describe, expect, it } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { pedidoDeTeste } from "@/lib/admin/regras/pedidos-de-teste"
import { filialDeTeste } from "./filial-de-teste"
import { porFilial } from "./por-filial"
import type { ComFilial } from "./tipos"

const CENTRO = filialDeTeste("centro", { nome: "Centro" })
const ZONA_SUL = filialDeTeste("zona-sul", { nome: "Zona Sul", ordem: 2 })
const BURGER = filialDeTeste("burger", { nome: "Burger House", ordem: 3 })
const DIA = new Date(2026, 10, 13, 12)

function pedido(id: number, filialId: string, total: number, mudancas: Partial<Pedido> = {}) {
  return { ...pedidoDeTeste(id, DIA, total, mudancas), filialId } satisfies ComFilial<Pedido>
}

describe("porFilial", () => {
  it("soma pedidos, faturamento e ticket de cada filial", () => {
    const linhas = porFilial(
      [pedido(1, "centro", 100), pedido(2, "centro", 50), pedido(3, "zona-sul", 30)],
      [CENTRO, ZONA_SUL],
    )

    expect(linhas).toEqual([
      {
        filialId: "centro",
        nome: "Centro",
        pedidos: 2,
        faturamento: 150,
        ticket: 75,
        percentual: (150 / 180) * 100,
      },
      {
        filialId: "zona-sul",
        nome: "Zona Sul",
        pedidos: 1,
        faturamento: 30,
        ticket: 30,
        percentual: (30 / 180) * 100,
      },
    ])
  })

  it("ordena do maior faturamento para o menor", () => {
    const linhas = porFilial(
      [pedido(1, "centro", 10), pedido(2, "zona-sul", 90)],
      [CENTRO, ZONA_SUL],
    )

    expect(linhas.map((linha) => linha.filialId)).toEqual(["zona-sul", "centro"])
  })

  it("mantém a filial sem pedidos com tudo zerado", () => {
    const linhas = porFilial([pedido(1, "centro", 80)], [CENTRO, BURGER])

    expect(linhas[1]).toEqual({
      filialId: "burger",
      nome: "Burger House",
      pedidos: 0,
      faturamento: 0,
      ticket: 0,
      percentual: 0,
    })
  })

  it("não conta pedido cancelado nem aguardando pagamento", () => {
    const linhas = porFilial(
      [
        pedido(1, "centro", 100),
        pedido(2, "centro", 40, { status: "cancelado" }),
        pedido(3, "centro", 60, { status: "aguardando-pagamento" }),
      ],
      [CENTRO],
    )

    expect(linhas[0]).toMatchObject({ pedidos: 1, faturamento: 100, percentual: 100 })
  })

  it("com todas as filiais sem pedido, o percentual é zero", () => {
    const linhas = porFilial([], [CENTRO, ZONA_SUL])

    expect(linhas.map((linha) => linha.percentual)).toEqual([0, 0])
  })
})
