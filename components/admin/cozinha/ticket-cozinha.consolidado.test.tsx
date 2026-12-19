import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { TicketCozinha } from "./ticket-cozinha"

const emPreparo = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido
const daZonaSul: Pedido = { ...emPreparo, filialId: "pizzaria-zona-sul" }

function renderizar(pedido: Pedido) {
  render(
    <TicketCozinha
      pedido={pedido}
      agora={new Date(pedido.criadoEm)}
      ocupado={false}
      aoAvancar={vi.fn()}
      aoAbrir={vi.fn()}
    />,
  )
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

describe("TicketCozinha consolidado", () => {
  it("mostra a etiqueta da filial do pedido", () => {
    renderizar(daZonaSul)
    expect(screen.getByText("Zona Sul")).toBeInTheDocument()
  })

  it("com uma filial escolhida, não mostra a etiqueta", () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    renderizar(daZonaSul)
    expect(screen.queryByText("Zona Sul")).not.toBeInTheDocument()
  })
})
