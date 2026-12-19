import { render, screen } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { AGORA_DE_TESTE, PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { FaixaDeStatus } from "./faixa-de-status"

const base = PEDIDOS_DE_TESTE[2]
const minutosAtras = (minutos: number) =>
  new Date(AGORA_DE_TESTE.getTime() - minutos * 60_000).toISOString()

const pedidoEm = (status: Pedido["status"]): Pedido => ({
  ...base,
  status,
  historico: [
    { status: "recebido", em: minutosAtras(30) },
    { status, em: minutosAtras(12) },
  ],
})

describe("FaixaDeStatus", () => {
  test("pedido novo mostra só o status, sem tempo de preparo", () => {
    render(<FaixaDeStatus pedido={pedidoEm("recebido")} agora={AGORA_DE_TESTE} />)

    expect(screen.getByText("Novo")).toBeInTheDocument()
    expect(screen.queryByText(/Preparando há/)).not.toBeInTheDocument()
  })

  test("em preparo diz há quantos minutos o preparo começou", () => {
    render(<FaixaDeStatus pedido={pedidoEm("em-preparo")} agora={AGORA_DE_TESTE} />)

    expect(screen.getByText("Em preparo")).toBeInTheDocument()
    expect(screen.getByText("Preparando há 12 min")).toBeInTheDocument()
  })

  test("a faixa marca o tom do status para a identidade de cada etapa", () => {
    const { rerender } = render(
      <FaixaDeStatus pedido={pedidoEm("recebido")} agora={AGORA_DE_TESTE} />,
    )
    expect(screen.getByTestId("faixa-de-status")).toHaveAttribute("data-tom", "novo")

    rerender(<FaixaDeStatus pedido={pedidoEm("em-preparo")} agora={AGORA_DE_TESTE} />)
    expect(screen.getByTestId("faixa-de-status")).toHaveAttribute("data-tom", "preparo")
  })
})
