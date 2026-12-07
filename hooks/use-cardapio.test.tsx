import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, test } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useCardapio } from "./use-cardapio"

function envolver({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
}

beforeEach(() => {
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
})

describe("useCardapio", () => {
  test("espera ler a loja salva antes de buscar, para não mostrar a loja errada", async () => {
    const { result } = renderHook(() => useCardapio(), { wrapper: envolver })
    await new Promise((resolver) => setTimeout(resolver, 600))
    expect(result.current.data).toBeUndefined()
  })

  test("traz o cardápio da loja escolhida", async () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
    const { result } = renderHook(() => useCardapio(), { wrapper: envolver })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.map((categoria) => categoria.nome)).toContain("Antibióticos")
  })

  test("traz o cardápio da filial escolhida e refaz a busca quando a filial muda", async () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useLojaAtual.setState({ hidratada: true })
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    const { result } = renderHook(() => useCardapio(), { wrapper: envolver })
    await waitFor(() => expect(result.current.data).toBeDefined())
    const ids = (categorias: typeof result.current.data) =>
      categorias?.flatMap((categoria) => categoria.produtos.map((produto) => produto.id)) ?? []
    expect(ids(result.current.data)).not.toContain("frango")
    expect(ids(result.current.data)).toContain("calabresa")

    act(() => useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house"))
    await waitFor(() =>
      expect(result.current.data?.map((categoria) => categoria.nome)).toContain("Hambúrgueres"),
    )
  })
})
