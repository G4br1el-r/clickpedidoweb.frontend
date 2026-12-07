import { render, screen } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import { Revelar } from "./revelar"

describe("Revelar", () => {
  test("aberto, mostra o conteúdo", () => {
    render(<Revelar aberto>Detalhe do pagamento</Revelar>)
    expect(screen.getByText("Detalhe do pagamento")).toBeInTheDocument()
  })

  test("fechado, não renderiza o conteúdo", () => {
    render(<Revelar aberto={false}>Detalhe do pagamento</Revelar>)
    expect(screen.queryByText("Detalhe do pagamento")).not.toBeInTheDocument()
  })
})
