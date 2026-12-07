import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider, useTheme } from "next-themes"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { DURACAO_DA_TROCA_DE_TEMA_EM_MS, useTemaSuave } from "./use-tema-suave"

function Botao() {
  const { trocar } = useTemaSuave()
  const { theme } = useTheme()
  return (
    <button type="button" onClick={() => trocar("dark")}>
      Escurecer ({theme})
    </button>
  )
}

function renderizar() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <div className="painel-admin" data-testid="painel">
        <Botao />
      </div>
    </ThemeProvider>,
  )
}

function simularMovimentoReduzido(reduzido: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (consulta) =>
      ({
        matches: reduzido && consulta.includes("reduce"),
        media: consulta,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => vi.useRealTimers())

describe("useTemaSuave", () => {
  test("marca o painel durante a troca e tira a marca depois", async () => {
    simularMovimentoReduzido(false)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderizar()

    await usuario.click(screen.getByRole("button", { name: /Escurecer/ }))
    expect(screen.getByTestId("painel")).toHaveClass("trocando-tema")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURACAO_DA_TROCA_DE_TEMA_EM_MS * 3)
    })
    expect(screen.getByTestId("painel")).not.toHaveClass("trocando-tema")
    expect(document.documentElement).toHaveClass("dark")
  })

  test("com movimento reduzido troca na hora, sem marca", async () => {
    simularMovimentoReduzido(true)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderizar()

    await usuario.click(screen.getByRole("button", { name: /Escurecer/ }))

    expect(screen.getByTestId("painel")).not.toHaveClass("trocando-tema")
    expect(document.documentElement).toHaveClass("dark")
  })
})
