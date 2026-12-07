import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { useProtecaoDeSaida } from "./protecao-de-saida"

function Tela({
  sujo,
  aoNavegar,
  href = "/admin/pedidos",
  alvo,
}: {
  sujo: boolean
  aoNavegar: () => void
  href?: string
  alvo?: string
}) {
  const dialogo = useProtecaoDeSaida(sujo)
  return (
    <>
      <a
        href={href}
        target={alvo}
        onClick={(evento) => {
          evento.preventDefault()
          aoNavegar()
        }}
      >
        Pedidos
      </a>
      {dialogo}
    </>
  )
}

describe("useProtecaoDeSaida", () => {
  test("sem alterações, o link navega direto", async () => {
    const aoNavegar = vi.fn()
    render(<Tela sujo={false} aoNavegar={aoNavegar} />)

    await userEvent.click(screen.getByRole("link", { name: "Pedidos" }))

    expect(aoNavegar).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("com alterações, pergunta antes e só navega ao confirmar a saída", async () => {
    const aoNavegar = vi.fn()
    render(<Tela sujo aoNavegar={aoNavegar} />)

    await userEvent.click(screen.getByRole("link", { name: "Pedidos" }))

    expect(aoNavegar).not.toHaveBeenCalled()
    expect(await screen.findByRole("alertdialog", { name: "Sair sem salvar?" })).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Sair sem salvar" }))

    expect(aoNavegar).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("continuar editando fecha a pergunta e não navega", async () => {
    const aoNavegar = vi.fn()
    render(<Tela sujo aoNavegar={aoNavegar} />)

    await userEvent.click(screen.getByRole("link", { name: "Pedidos" }))
    await userEvent.click(await screen.findByRole("button", { name: "Continuar editando" }))

    expect(aoNavegar).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("link que abre em outra aba não é interceptado", async () => {
    const aoNavegar = vi.fn()
    render(<Tela sujo aoNavegar={aoNavegar} alvo="_blank" />)

    await userEvent.click(screen.getByRole("link", { name: "Pedidos" }))

    expect(aoNavegar).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("link para a própria página não é interceptado", async () => {
    const aoNavegar = vi.fn()
    render(<Tela sujo aoNavegar={aoNavegar} href={`${window.location.pathname}#topo`} />)

    await userEvent.click(screen.getByRole("link", { name: "Pedidos" }))

    expect(aoNavegar).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })
})
