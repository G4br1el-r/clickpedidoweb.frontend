import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { FalhaAoCarregar } from "./falha-ao-carregar"

describe("FalhaAoCarregar", () => {
  test("avisa o que falhou e o botão tenta de novo", async () => {
    const aoTentar = vi.fn()
    render(<FalhaAoCarregar titulo="Não deu para carregar a fila" aoTentar={aoTentar} />)

    expect(screen.getByRole("alert")).toHaveTextContent("Não deu para carregar a fila")
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }))

    expect(aoTentar).toHaveBeenCalledTimes(1)
  })
})
