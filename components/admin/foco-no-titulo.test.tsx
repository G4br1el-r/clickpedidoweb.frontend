import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { FocoNoTitulo } from "./foco-no-titulo"

const pagina = vi.hoisted(() => ({ caminho: "/admin" }))
vi.mock("next/navigation", () => ({ usePathname: () => pagina.caminho }))

function Casca({ titulo }: { titulo: string | null }) {
  return (
    <>
      <FocoNoTitulo />
      <main>{titulo && <h1>{titulo}</h1>}</main>
    </>
  )
}

beforeEach(() => {
  pagina.caminho = "/admin"
})

describe("FocoNoTitulo", () => {
  test("na primeira pintura não rouba o foco", () => {
    render(<Casca titulo="Visão geral" />)

    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus()
  })

  test("ao trocar de módulo, o foco vai para o título da página nova", async () => {
    const { rerender } = render(<Casca titulo="Visão geral" />)

    pagina.caminho = "/admin/fila"
    rerender(<Casca titulo="Fila de pedidos" />)

    const titulo = screen.getByRole("heading", { level: 1, name: "Fila de pedidos" })
    await waitFor(() => expect(titulo).toHaveFocus())
    expect(titulo).toHaveAttribute("tabindex", "-1")
  })

  test("espera o título aparecer quando a página ainda está carregando", async () => {
    const { rerender } = render(<Casca titulo="Visão geral" />)

    pagina.caminho = "/admin/fila"
    rerender(<Casca titulo={null} />)
    rerender(<Casca titulo="Fila de pedidos" />)

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "Fila de pedidos" })).toHaveFocus(),
    )
  })
})
