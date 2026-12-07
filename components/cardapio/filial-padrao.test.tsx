import { render } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { FilialPadrao } from "./filial-padrao"

function lerTudo() {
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

describe("FilialPadrao", () => {
  test("espera ler o que está salvo antes de escolher qualquer filial", () => {
    render(<FilialPadrao />)
    expect(useFilialDaVitrine.getState().escolhas).toEqual({})
  })

  test("no primeiro acesso, pré-seleciona a primeira filial da loja", () => {
    lerTudo()
    render(<FilialPadrao />)
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-centro" })
  })

  test("respeita a filial que a pessoa já escolheu", () => {
    lerTudo()
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    render(<FilialPadrao />)
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-zona-sul" })
  })

  test("loja com uma filial só não ganha escolha", () => {
    lerTudo()
    useLojaAtual.setState({ id: "drogaria-bem-estar" })
    render(<FilialPadrao />)
    expect(useFilialDaVitrine.getState().escolhas).toEqual({})
  })
})
