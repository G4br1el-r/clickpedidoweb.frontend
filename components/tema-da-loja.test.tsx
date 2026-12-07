import { act, render, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { TemaDaLoja } from "./tema-da-loja"

const caminho = vi.hoisted(() => ({ atual: "/" }))
vi.mock("next/navigation", () => ({ usePathname: () => caminho.atual }))

beforeEach(() => {
  caminho.atual = "/"
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  delete document.documentElement.dataset.loja
  document.title = "Casa da Pizza · Cardápio"
})

describe("TemaDaLoja", () => {
  test("veste a página com a loja escolhida e troca junto com o seletor", () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
    render(<TemaDaLoja />)
    expect(document.documentElement.dataset.loja).toBe("drogaria-bem-estar")
    expect(document.title).toBe("Drogaria Bem Estar · Cardápio")

    act(() => useLojaAtual.getState().escolher("casa-da-pizza"))
    expect(document.documentElement.dataset.loja).toBeUndefined()
    expect(document.title).toBe("Casa da Pizza · Cardápio")
  })

  test("se o Next escrever o título depois, a aba continua com o nome da loja escolhida", async () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
    render(<TemaDaLoja />)
    document.title = "Casa da Pizza · Cardápio"
    await waitFor(() => expect(document.title).toBe("Drogaria Bem Estar · Cardápio"))
  })

  test("no painel, a loja não muda as cores", () => {
    caminho.atual = "/admin/pedidos"
    useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
    render(<TemaDaLoja />)
    expect(document.documentElement.dataset.loja).toBeUndefined()
  })

  describe("com filiais", () => {
    beforeEach(() => {
      useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
      useLojaAtual.setState({ hidratada: true })
    })

    test("a filial de negócio próprio veste a página com a vitrine dela e dá o nome ao título", () => {
      useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house")
      render(<TemaDaLoja />)
      expect(document.documentElement.dataset.loja).toBe("burger-house")
      expect(document.title).toBe("Burger House · Cardápio")

      act(() => useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-centro"))
      expect(document.documentElement.dataset.loja).toBeUndefined()
      expect(document.title).toBe("Casa da Pizza · Cardápio")
    })

    test("a filial de variação mantém as cores e o nome da loja", () => {
      useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
      render(<TemaDaLoja />)
      expect(document.documentElement.dataset.loja).toBeUndefined()
      expect(document.title).toBe("Casa da Pizza · Cardápio")
    })

    test("no painel, a filial própria não muda as cores", () => {
      caminho.atual = "/admin/pedidos"
      useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house")
      render(<TemaDaLoja />)
      expect(document.documentElement.dataset.loja).toBeUndefined()
    })
  })
})
