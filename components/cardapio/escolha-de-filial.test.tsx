import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { EscolhaDeFilial } from "./escolha-de-filial"

function hidratar() {
  useLojaAtual.setState({ hidratada: true })
  useFilialDaVitrine.setState({ hidratada: true })
  useRegistroDeFiliais.setState({ hidratado: true })
}

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  useRegistroDeFiliais.setState({ hidratado: false })
})

describe("EscolhaDeFilial", () => {
  test("não aparece antes de ler a loja, a filial e o registro deste navegador", () => {
    render(<EscolhaDeFilial />)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    useLojaAtual.setState({ hidratada: true })
    useFilialDaVitrine.setState({ hidratada: true })
    render(<EscolhaDeFilial />)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  test("no primeiro acesso, lista as filiais ativas com nome, segmento e endereço", () => {
    hidratar()
    render(<EscolhaDeFilial />)
    const janela = screen.getByRole("dialog", { name: "Escolha a filial" })
    const opcoes = within(janela).getAllByRole("button")
    expect(opcoes.map((opcao) => opcao.textContent)).toEqual([
      "CentroPizzariaAv. da Tradição Italiana, 120, Centro",
      "Zona SulPizzariaRua dos Sabiás, 455, Jardim Satélite",
      "Burger HouseLanchoneteAv. Cassiano Ricardo, 620 - Jardim Aquarius",
    ])
  })

  test("filial desativada não é oferecida", () => {
    hidratar()
    useRegistroDeFiliais.getState().alternar("pizzaria-zona-sul")
    render(<EscolhaDeFilial />)
    expect(screen.queryByRole("button", { name: /Zona Sul/ })).not.toBeInTheDocument()
  })

  test("não fecha com Esc nem por clique fora", async () => {
    hidratar()
    const usuario = userEvent.setup()
    render(<EscolhaDeFilial />)
    await usuario.keyboard("{Escape}")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    fireEvent.pointerUp(document.body)
    fireEvent.click(document.body)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument()
  })

  test("escolher uma filial grava a escolha e fecha a janela", async () => {
    hidratar()
    const usuario = userEvent.setup()
    render(<EscolhaDeFilial />)
    await usuario.click(screen.getByRole("button", { name: /Burger House/ }))
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-burger-house" })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  test("não aparece se a filial desta loja já foi escolhida", () => {
    hidratar()
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-centro")
    render(<EscolhaDeFilial />)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  test("não aparece numa loja com uma filial só", () => {
    hidratar()
    useLojaAtual.setState({ id: "drogaria-bem-estar" })
    render(<EscolhaDeFilial />)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  test("trocar de loja para outra com filiais e sem escolha abre a janela de novo", () => {
    hidratar()
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-centro")
    useLojaAtual.setState({ id: "adega-da-vila" })
    render(<EscolhaDeFilial />)
    expect(screen.getByRole("dialog", { name: "Escolha a filial" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Vila Carmem/ })).toBeInTheDocument()
  })
})
