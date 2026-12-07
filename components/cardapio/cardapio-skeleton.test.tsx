import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { useLojaAtual } from "@/lib/loja-atual"
import { CardapioSkeleton } from "./cardapio-skeleton"

beforeEach(() => {
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
})

describe("espera do cardápio", () => {
  test("a pizzaria espera com o próprio carregador e a frase do ofício", () => {
    render(<CardapioSkeleton />)
    const espera = screen.getByRole("status", { name: "Carregando cardápio" })
    expect(espera).toHaveTextContent("Acendendo o forno")
    expect(screen.getByTestId("carregador-pizzaria")).toBeInTheDocument()
  })

  test("a farmácia espera com o carregador dela", () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar" })
    render(<CardapioSkeleton />)
    expect(screen.getByText("Organizando as prateleiras")).toBeInTheDocument()
    expect(screen.getByTestId("carregador-farmacia")).toBeInTheDocument()
  })

  test("a espera neutra não cita a loja e mantém a mesma estrutura da espera da loja", () => {
    render(<CardapioSkeleton neutro />)
    const espera = screen.getByRole("status", { name: "Carregando cardápio" })
    expect(espera).not.toHaveTextContent("Acendendo o forno")
    expect(screen.queryByTestId("carregador-pizzaria")).not.toBeInTheDocument()
    expect(screen.getByTestId("esqueleto-linha-1")).toBeInTheDocument()
    expect(screen.getByTestId("esqueleto-banner-grande")).toBeInTheDocument()
    expect(screen.getByTestId("esqueleto-capa")).toBeInTheDocument()
  })

  test("a espera da loja já escolhida não repete a capa, que o cabeçalho real mostra", () => {
    render(<CardapioSkeleton />)
    expect(screen.queryByTestId("esqueleto-capa")).not.toBeInTheDocument()
  })
})
