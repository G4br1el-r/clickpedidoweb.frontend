import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { ChipsDosFiltros } from "./chips-dos-filtros"

const CAMPOS = [
  {
    id: "status",
    titulo: "Status",
    opcoes: [
      { valor: "recebido", rotulo: "Recebido" },
      { valor: "cancelado", rotulo: "Cancelado" },
    ],
  },
  { id: "canal", titulo: "Canal", opcoes: [{ valor: "entrega", rotulo: "Entrega" }] },
]

describe("ChipsDosFiltros", () => {
  test("sem filtro, não mostra nada", () => {
    const { container } = render(<ChipsDosFiltros campos={CAMPOS} valores={{}} aoMudar={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  test("um chip por valor escolhido, que tira só aquele valor", async () => {
    const aoMudar = vi.fn()
    render(
      <ChipsDosFiltros
        campos={CAMPOS}
        valores={{ status: ["recebido", "cancelado"], canal: ["entrega"] }}
        aoMudar={aoMudar}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Tirar o filtro Status: Cancelado" }))

    expect(screen.getByRole("button", { name: "Tirar o filtro Status: Recebido" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Tirar o filtro Canal: Entrega" })).toBeVisible()
    expect(aoMudar).toHaveBeenCalledWith({ status: ["recebido"], canal: ["entrega"] })
  })

  test("limpar tudo esvazia todos os campos", async () => {
    const aoMudar = vi.fn()
    render(
      <ChipsDosFiltros
        campos={CAMPOS}
        valores={{ status: ["recebido"], canal: ["entrega"] }}
        aoMudar={aoMudar}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }))

    expect(aoMudar).toHaveBeenCalledWith({ status: [], canal: [] })
  })
})
