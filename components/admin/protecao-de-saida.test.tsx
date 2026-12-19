import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { useFecharComConfirmacao, useProtecaoDeSaida } from "./protecao-de-saida"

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

function Formulario({ aoFechar }: { aoFechar: () => void }) {
  const { tentarFechar, confirmacao } = useFecharComConfirmacao(aoFechar)
  return (
    <>
      <button type="button" onClick={tentarFechar}>
        Fechar
      </button>
      {confirmacao}
    </>
  )
}

function FormularioSujo({ aoFechar }: { aoFechar: () => void }) {
  const { tentarFechar, marcarSujo, confirmacao } = useFecharComConfirmacao(aoFechar)
  marcarSujo(true)
  return (
    <>
      <button type="button" onClick={tentarFechar}>
        Fechar
      </button>
      {confirmacao}
    </>
  )
}

describe("useFecharComConfirmacao", () => {
  test("sem mudanças, fecha direto", async () => {
    const aoFechar = vi.fn()
    render(<Formulario aoFechar={aoFechar} />)

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }))

    expect(aoFechar).toHaveBeenCalledOnce()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("com mudanças, pergunta antes; Continuar editando mantém aberto", async () => {
    const aoFechar = vi.fn()
    render(<FormularioSujo aoFechar={aoFechar} />)

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }))
    const dialogo = screen.getByRole("alertdialog", { name: "Descartar as mudanças?" })
    expect(dialogo).toHaveTextContent("Se fechar agora, essas mudanças se perdem.")

    await userEvent.click(screen.getByRole("button", { name: "Continuar editando" }))
    expect(aoFechar).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("com mudanças, Descartar fecha", async () => {
    const aoFechar = vi.fn()
    render(<FormularioSujo aoFechar={aoFechar} />)

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }))
    await userEvent.click(screen.getByRole("button", { name: "Descartar" }))

    expect(aoFechar).toHaveBeenCalledOnce()
  })
})
