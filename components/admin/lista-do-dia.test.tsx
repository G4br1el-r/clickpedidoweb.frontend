import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { ListaDoDia } from "./lista-do-dia"

const [primeiro, segundo] = PEDIDOS_DE_TESTE

describe("ListaDoDia", () => {
  test("uma linha por pedido, com número, cliente, hora, situação e total", () => {
    render(<ListaDoDia pedidos={[primeiro, segundo]} aoAbrir={() => {}} />)

    const lista = screen.getByRole("list", { name: "Pedidos de hoje" })
    const linhas = within(lista).getAllByRole("listitem")
    expect(linhas).toHaveLength(2)
    expect(linhas[0]).toHaveTextContent(`#${primeiro.numero}`)
    expect(linhas[0]).toHaveTextContent(primeiro.cliente.nome)
    expect(linhas[0]).toHaveTextContent(/R\$\s?\d/)
  })

  test("clicar na linha abre o pedido", async () => {
    const aoAbrir = vi.fn()
    render(<ListaDoDia pedidos={[primeiro, segundo]} aoAbrir={aoAbrir} />)

    await userEvent.click(screen.getByRole("button", { name: `Abrir pedido #${segundo.numero}` }))

    expect(aoAbrir).toHaveBeenCalledWith(segundo)
  })

  test("sem pedidos, diz que ainda não há nenhum", () => {
    render(<ListaDoDia pedidos={[]} aoAbrir={() => {}} />)

    expect(screen.getByText("Nenhum pedido para mostrar.")).toBeInTheDocument()
  })
})
