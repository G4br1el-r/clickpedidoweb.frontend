import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { Paginador } from "./paginador"

describe("Paginador", () => {
  test("diz em que página está e quantas existem", () => {
    render(<Paginador pagina={0} total={3} aoMudar={vi.fn()} />)

    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument()
  })

  test("com muitas páginas, some com as bolinhas e fica só o texto", () => {
    render(<Paginador pagina={0} total={40} aoMudar={vi.fn()} />)

    expect(screen.getByText("Página 1 de 40")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Ir para a página 2" })).not.toBeInTheDocument()
  })

  test("as setas passam para a próxima e voltam para a anterior", async () => {
    const aoMudar = vi.fn()
    render(<Paginador pagina={1} total={3} aoMudar={aoMudar} />)

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    await userEvent.click(screen.getByRole("button", { name: "Página anterior" }))

    expect(aoMudar).toHaveBeenNthCalledWith(1, 2)
    expect(aoMudar).toHaveBeenNthCalledWith(2, 0)
  })

  test("na primeira não volta e na última não avança: dá a volta pelo outro lado", async () => {
    const aoMudar = vi.fn()
    const { rerender } = render(<Paginador pagina={0} total={3} aoMudar={aoMudar} />)
    await userEvent.click(screen.getByRole("button", { name: "Página anterior" }))
    expect(aoMudar).toHaveBeenLastCalledWith(2)

    rerender(<Paginador pagina={2} total={3} aoMudar={aoMudar} />)
    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    expect(aoMudar).toHaveBeenLastCalledWith(0)
  })

  test("as bolinhas levam direto a uma página e marcam a atual", async () => {
    const aoMudar = vi.fn()
    render(<Paginador pagina={1} total={3} aoMudar={aoMudar} />)

    expect(screen.getByRole("button", { name: "Ir para a página 2" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    await userEvent.click(screen.getByRole("button", { name: "Ir para a página 3" }))
    expect(aoMudar).toHaveBeenCalledWith(2)
  })
})
