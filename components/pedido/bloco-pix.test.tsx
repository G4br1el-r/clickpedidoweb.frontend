import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useLojaAtual } from "@/lib/loja-atual"
import type { Pedido } from "@/lib/sacola"
import { BlocoPix } from "./bloco-pix"

const CRIADO = new Date("2026-11-08T21:00:00-03:00").getTime()
const TRINTA_MINUTOS_MS = 30 * 60 * 1000
const UM_MINUTO_MS = 60 * 1000

const pedido: Pedido = {
  numero: 2234,
  itens: [],
  subtotal: 80,
  taxaEntrega: 8,
  total: 88,
  criadoEm: CRIADO,
  tipo: "entrega",
  pagamento: "pix",
}

beforeEach(() => {
  useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
})

describe("BlocoPix", () => {
  test("dentro da validade, mostra quanto falta e a barra de tempo", () => {
    render(<BlocoPix pedido={pedido} agora={CRIADO + UM_MINUTO_MS} onGerarNovo={vi.fn()} />)
    expect(screen.getByText("29:00")).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "Validade do Pix" })).toHaveAttribute(
      "aria-valuenow",
      "97",
    )
    expect(screen.queryByText("Pix expirado")).not.toBeInTheDocument()
  })

  test("vencido, avisa e oferece gerar um código novo", async () => {
    const gerarNovo = vi.fn()
    render(<BlocoPix pedido={pedido} agora={CRIADO + TRINTA_MINUTOS_MS} onGerarNovo={gerarNovo} />)
    expect(screen.getByText("Pix expirado")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Copiar código Pix" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Gerar novo código" }))
    expect(gerarNovo).toHaveBeenCalledOnce()
  })
})
