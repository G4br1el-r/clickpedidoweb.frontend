import { render, screen, within } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import { Passos } from "./passos"

describe("Passos", () => {
  test("no celular o rótulo de Pagamento é curto, sem perder o nome inteiro para leitor de tela", () => {
    render(<Passos atual={0} alcancado={0} aoIr={() => {}} />)

    const lista = screen.getByRole("navigation", { name: "Passos para finalizar o pedido" })
    const pagar = within(lista).getByText("Pagar")
    expect(pagar).toHaveClass("sm:hidden")
    expect(within(lista).getAllByText("Pagamento")).toHaveLength(2)
    expect(within(lista).getByRole("button", { name: /Pagamento/ })).toBeInTheDocument()
  })

  test("o passo atual é anunciado como atual", () => {
    render(<Passos atual={1} alcancado={1} aoIr={() => {}} />)

    expect(screen.getByRole("button", { current: "step" })).toHaveTextContent("Entrega")
  })
})
