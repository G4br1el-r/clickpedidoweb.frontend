import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { ModoTelevisao } from "./modo-televisao"

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 13, 20, 30) })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("ModoTelevisao", () => {
  test("ocupa a tela só com o que a pessoa colocou dentro, o título e a hora", () => {
    render(
      <ModoTelevisao titulo="Fila de pedidos" aoSair={() => {}}>
        <p>Quadro</p>
      </ModoTelevisao>,
    )

    const tela = screen.getByRole("region", { name: "Modo televisão" })
    expect(tela).toHaveTextContent("Quadro")
    expect(screen.getByRole("heading", { name: "Fila de pedidos" })).toBeInTheDocument()
    expect(tela).toHaveTextContent("20:30")
  })

  test("paginado, a tela não cria barra de rolagem; rolando, ela rola só na vertical", () => {
    const { rerender } = render(
      <ModoTelevisao titulo="Cozinha" aoSair={() => {}} semRolagem>
        <p>Quadro</p>
      </ModoTelevisao>,
    )
    const tela = screen.getByRole("region", { name: "Modo televisão" })
    expect(tela).toHaveClass("overflow-hidden")

    rerender(
      <ModoTelevisao titulo="Cozinha" aoSair={() => {}}>
        <p>Quadro</p>
      </ModoTelevisao>,
    )
    expect(tela).toHaveClass("overflow-y-auto", "overflow-x-hidden")
  })

  test("o botão de sair avisa quem chamou", async () => {
    const aoSair = vi.fn()
    render(
      <ModoTelevisao titulo="Fila de pedidos" aoSair={aoSair}>
        <p>Quadro</p>
      </ModoTelevisao>,
    )

    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole("button", { name: "Sair do modo televisão" }))

    expect(aoSair).toHaveBeenCalledTimes(1)
  })

  test("Esc também sai", () => {
    const aoSair = vi.fn()
    render(
      <ModoTelevisao titulo="Fila de pedidos" aoSair={aoSair}>
        <p>Quadro</p>
      </ModoTelevisao>,
    )

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })

    expect(aoSair).toHaveBeenCalledTimes(1)
  })
})
