import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { ContagemParaSair } from "./contagem-para-sair"

const PRONTO_EM = new Date("2026-11-13T20:30:00-03:00")

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(PRONTO_EM.getTime() + 30_000))
})
afterEach(() => vi.useRealTimers())

describe("ContagemParaSair", () => {
  test("diz quantos segundos faltam para o pronto sair da tela", () => {
    render(<ContagemParaSair prontoEm={PRONTO_EM.toISOString()} segundos={90} />)

    expect(screen.getByText("Sai em 60 s")).toBeInTheDocument()
  })

  test("conta para baixo a cada segundo", () => {
    render(<ContagemParaSair prontoEm={PRONTO_EM.toISOString()} segundos={90} />)

    act(() => vi.advanceTimersByTime(10_000))

    expect(screen.getByText("Sai em 50 s")).toBeInTheDocument()
  })

  test("com a opção 'nunca', não mostra nada", () => {
    render(<ContagemParaSair prontoEm={PRONTO_EM.toISOString()} segundos={0} />)

    expect(screen.queryByText(/Sai em/)).not.toBeInTheDocument()
  })
})
