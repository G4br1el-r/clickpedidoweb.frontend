import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { VazioDoFiltro } from "./vazio-do-filtro"

describe("VazioDoFiltro", () => {
  test("diz o que não foi achado, explica e limpa os filtros", async () => {
    const aoLimpar = vi.fn()
    render(
      <VazioDoFiltro
        titulo="Nenhum lote com esses filtros"
        descricao="A busca olha o produto e o código do lote."
        aoLimpar={aoLimpar}
      />,
    )

    expect(screen.getByText("Nenhum lote com esses filtros")).toBeInTheDocument()
    expect(screen.getByText("A busca olha o produto e o código do lote.")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }))
    expect(aoLimpar).toHaveBeenCalledOnce()
  })
})
