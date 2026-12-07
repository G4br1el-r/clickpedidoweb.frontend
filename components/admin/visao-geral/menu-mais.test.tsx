import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { MenuMais } from "./menu-mais"

describe("MenuMais", () => {
  test("abre com Imprimir e Pedidos, e Imprimir dispara a impressão", async () => {
    const aoImprimir = vi.fn()
    const usuario = userEvent.setup()
    render(<MenuMais imprimindo={false} aoImprimir={aoImprimir} />)

    await usuario.click(screen.getByRole("button", { name: "Mais ações" }))

    expect(screen.getByRole("menuitem", { name: "Pedidos" })).toHaveAttribute(
      "href",
      "/admin/pedidos",
    )
    await usuario.click(screen.getByRole("menuitem", { name: "Imprimir" }))
    expect(aoImprimir).toHaveBeenCalledOnce()
  })

  test("sem dados ou montando a folha, Imprimir fica desligado", async () => {
    const usuario = userEvent.setup()
    render(<MenuMais imprimindo aoImprimir={() => {}} />)

    await usuario.click(screen.getByRole("button", { name: "Mais ações" }))

    expect(screen.getByRole("menuitem", { name: /Montando a folha/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  test("o gatilho tem 44 px de altura e some do notebook em diante", () => {
    render(<MenuMais imprimindo={false} aoImprimir={() => {}} />)

    expect(screen.getByRole("button", { name: "Mais ações" })).toHaveClass("min-h-11", "md:hidden")
  })
})
