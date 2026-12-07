import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, test } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useFilialAtual } from "../filial-atual"
import { useSegmentoAtual } from "../segmento-atual"
import { useUsuarioAtual } from "../usuario-atual"
import { useEscopoDoAdmin, useListaEmEscopo } from "./escopo"

function Provedor({ children }: { children: ReactNode }) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
}

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("useEscopoDoAdmin com funcionário", () => {
  test("o Caixa de uma filial só enxerga essa filial e não vê o seletor", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.filiais.map((filial) => filial.id)).toEqual(["pizzaria-centro"])
    expect(result.current.escopo.ativa?.id).toBe("pizzaria-centro")
    expect(result.current.escopo.mostraSeletor).toBe(false)
  })

  test("a escolha de uma filial fora do vínculo é ignorada", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    useFilialAtual.getState().escolher("pizzaria-burger-house")

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.escopo.ativa?.id).toBe("pizzaria-centro")
  })

  test("o Gerente, com todas as filiais, enxerga as três", () => {
    useUsuarioAtual.getState().escolher("pizzaria-gerente")

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.filiais).toHaveLength(3)
    expect(result.current.escopo.consolidado).toBe(true)
  })

  test("com duas filiais no vínculo, consolida só essas duas", () => {
    const equipe = useEquipe.getState()
    const caixa = equipe.funcionarios.find((funcionario) => funcionario.id === "pizzaria-caixa")
    if (!caixa) throw new Error("A demonstração precisa ter o caixa da pizzaria")
    equipe.salvarFuncionario(
      { ...caixa, filiaisIds: ["pizzaria-zona-sul", "pizzaria-burger-house"] },
      "pizzaria-dono",
    )
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.escopo.emEscopo.map((filial) => filial.id)).toEqual([
      "pizzaria-zona-sul",
      "pizzaria-burger-house",
    ])
    expect(result.current.escopo.consolidado).toBe(true)
    expect(result.current.escopo.mostraSeletor).toBe(true)
  })

  test("funcionário sem nenhuma filial no vínculo não enxerga filial", () => {
    const equipe = useEquipe.getState()
    const caixa = equipe.funcionarios.find((funcionario) => funcionario.id === "pizzaria-caixa")
    if (!caixa) throw new Error("A demonstração precisa ter o caixa da pizzaria")
    equipe.salvarFuncionario({ ...caixa, filiaisIds: [] }, "pizzaria-dono")
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.filiais).toEqual([])
    expect(result.current.escopo.emEscopo).toEqual([])
  })
})

describe("useEscopoDoAdmin", () => {
  test("abre consolidado, com as filiais da loja do segmento escolhido", () => {
    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.filiais.map((filial) => filial.id)).toEqual([
      "pizzaria-centro",
      "pizzaria-zona-sul",
      "pizzaria-burger-house",
    ])
    expect(result.current.escopo.consolidado).toBe(true)
    expect(result.current.segmento).toBe("pizzaria")
  })

  test("escolher uma filial muda o escopo e o segmento efetivo", () => {
    const { result } = renderHook(() => useEscopoDoAdmin())

    act(() => useFilialAtual.getState().escolher("pizzaria-burger-house"))

    expect(result.current.escopo.ativa?.id).toBe("pizzaria-burger-house")
    expect(result.current.segmento).toBe("lanchonete")
    expect(result.current.lojaId).toBe("pizzaria")
  })

  test("trocar de loja volta para todas, porque a filial escolhida não é dela", () => {
    const { result } = renderHook(() => useEscopoDoAdmin())
    act(() => useFilialAtual.getState().escolher("pizzaria-zona-sul"))

    act(() => useSegmentoAtual.getState().escolher("adega"))

    expect(result.current.escopo.ativa).toBeNull()
    expect(result.current.escopo.consolidado).toBe(true)
    expect(result.current.filiais.map((filial) => filial.id)).toEqual([
      "adega-vila",
      "adega-centro",
    ])
  })

  test("loja sem nenhuma filial cadastrada usa uma matriz com o nome do segmento", () => {
    useRegistroDeFiliais.getState().usar([])

    const { result } = renderHook(() => useEscopoDoAdmin())

    expect(result.current.escopo.ativa?.id).toBe("pizzaria")
    expect(result.current.segmento).toBe("pizzaria")
    expect(result.current.escopo.mostraSeletor).toBe(false)
  })
})

describe("useListaEmEscopo", () => {
  const opcoes = {
    chave: (filialId: string) => ["teste", filialId, "itens"],
    ler: async (_servidor: unknown, filial: { id: string }) => [{ id: 1, de: filial.id }],
  }

  test("consolidado, junta as listas das filiais e marca a filial de cada item", async () => {
    const { result } = renderHook(() => useListaEmEscopo(opcoes), { wrapper: Provedor })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data).toEqual([
      { id: 1, de: "pizzaria-centro", filialId: "pizzaria-centro" },
      { id: 1, de: "pizzaria-zona-sul", filialId: "pizzaria-zona-sul" },
      { id: 1, de: "pizzaria-burger-house", filialId: "pizzaria-burger-house" },
    ])
  })

  test("com uma filial escolhida, lê só dela", async () => {
    useFilialAtual.getState().escolher("pizzaria-zona-sul")

    const { result } = renderHook(() => useListaEmEscopo(opcoes), { wrapper: Provedor })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data).toEqual([
      { id: 1, de: "pizzaria-zona-sul", filialId: "pizzaria-zona-sul" },
    ])
  })

  test("enquanto lê, não há dados e está pendente", () => {
    const { result } = renderHook(() => useListaEmEscopo(opcoes), { wrapper: Provedor })

    expect(result.current.data).toBeUndefined()
    expect(result.current.isPending).toBe(true)
  })

  test("desativada, não lê nada", async () => {
    const { result } = renderHook(() => useListaEmEscopo({ ...opcoes, ativo: false }), {
      wrapper: Provedor,
    })

    await new Promise((pronto) => setTimeout(pronto, 20))
    expect(result.current.data).toBeUndefined()
    expect(result.current.isFetching).toBe(false)
  })

  test("o erro de uma filial vira o erro da lista", async () => {
    const falha = new Error("Sem conexão")
    const { result } = renderHook(
      () =>
        useListaEmEscopo({
          ...opcoes,
          ler: async (_servidor: unknown, filial: { id: string }) => {
            if (filial.id === "pizzaria-zona-sul") throw falha
            return [{ id: 1 }]
          },
        }),
      { wrapper: Provedor },
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBe(falha)
    expect(result.current.data).toBeUndefined()
  })
})
