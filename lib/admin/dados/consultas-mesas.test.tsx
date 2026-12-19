import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { clear } from "idb-keyval"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { useSegmentoAtual } from "../segmento-atual"
import { reiniciarServidores, servidorDo, usePedido } from "./consultas"
import {
  useAbrirComanda,
  useAlterarQuantidade,
  useDescartarComanda,
  useDividirComanda,
  useJuntarComandas,
  useJuntarMesas,
  useLancarNaMesa,
  useMesas,
  useSepararMesas,
} from "./consultas-mesas"

function envolver() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("consultas das mesas", () => {
  test("lançar na mesa traz a comanda nova para quem a tem aberta", async () => {
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 81 })
    const comanda = await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 1 }],
    })
    const { result } = renderHook(
      () => ({ comanda: usePedido(comanda.id), lancar: useLancarNaMesa() }),
      { wrapper: envolver() },
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(4))

    await act(() =>
      result.current.lancar.mutateAsync({
        mesaId: mesa.id,
        enviarParaCozinha: false,
        itens: [{ avulso: { nome: "Suco", preco: 9.5 }, quantidade: 1 }],
      }),
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(13.5))
  })

  test("a quantidade muda na hora e volta se o servidor recusar", async () => {
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 80 })
    const comanda = await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 1 }],
    })
    const [agua] = comanda.itens

    const { result } = renderHook(
      () => ({ comanda: usePedido(comanda.id), alterar: useAlterarQuantidade() }),
      { wrapper: envolver() },
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(4))

    act(() =>
      result.current.alterar.mutate({ pedidoId: comanda.id, itemId: agua.id, quantidade: 3 }),
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(12))

    // 1000 passa do máximo: a tela volta para o que o servidor tem.
    act(() =>
      result.current.alterar.mutate({ pedidoId: comanda.id, itemId: agua.id, quantidade: 1000 }),
    )
    await waitFor(() => expect(result.current.alterar.isError).toBe(true))
    expect(result.current.comanda.data?.itens[0].quantidade).toBe(3)
    expect(result.current.comanda.data?.total).toBe(12)
  })

  test("juntar e separar mesas aparece na lista de mesas", async () => {
    const api = servidorDo("pizzaria")
    const quatro = await api.mesas.criar({ numero: 84 })
    const cinco = await api.mesas.criar({ numero: 85 })
    const { result } = renderHook(
      () => ({ mesas: useMesas(), juntar: useJuntarMesas(), separar: useSepararMesas() }),
      { wrapper: envolver() },
    )
    await waitFor(() => expect(result.current.mesas.data?.length).toBeGreaterThan(0))

    await act(() => result.current.juntar.mutateAsync([quatro.id, cinco.id]))
    await waitFor(() => {
      const grupos = result.current.mesas.data?.filter((mesa) => mesa.grupoId) ?? []
      expect(grupos.map((mesa) => mesa.numero)).toEqual([84, 85])
    })

    const grupoId = result.current.mesas.data?.find((mesa) => mesa.grupoId)?.grupoId as string
    await act(() => result.current.separar.mutateAsync(grupoId))
    await waitFor(() => expect(result.current.mesas.data?.some((mesa) => mesa.grupoId)).toBe(false))
  })

  test("juntar comandas deixa a comanda que fica com os itens somados", async () => {
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 86 })
    const agua = { avulso: { nome: "Água", preco: 4 }, quantidade: 1 }
    const um = await api.mesas.lancar({ mesaId: mesa.id, enviarParaCozinha: false, itens: [agua] })
    const dois = await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      novaComanda: true,
      itens: [agua],
    })
    const { result } = renderHook(
      () => ({ comanda: usePedido(um.id), juntar: useJuntarComandas() }),
      { wrapper: envolver() },
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(4))

    await act(() => result.current.juntar.mutateAsync({ pedidoIds: [um.id, dois.id] }))

    await waitFor(() => expect(result.current.comanda.data?.total).toBe(8))
  })

  test("dividir uma comanda tira da origem o que foi para a nova", async () => {
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 87 })
    const comanda = await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 3 }],
    })
    const { result } = renderHook(
      () => ({ comanda: usePedido(comanda.id), dividir: useDividirComanda() }),
      { wrapper: envolver() },
    )
    await waitFor(() => expect(result.current.comanda.data?.total).toBe(12))

    await act(() =>
      result.current.dividir.mutateAsync({
        pedidoId: comanda.id,
        escolhidos: [{ itemId: comanda.itens[0].id, quantidade: 2 }],
      }),
    )

    await waitFor(() => expect(result.current.comanda.data?.total).toBe(4))
  })

  test("abrir e descartar comanda mudam a lista de comandas da mesa", async () => {
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 88 })
    await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 1 }],
    })
    const { result } = renderHook(
      () => ({ mesas: useMesas(), abrir: useAbrirComanda(), descartar: useDescartarComanda() }),
      { wrapper: envolver() },
    )
    const idsDaMesa = () =>
      result.current.mesas.data?.find((item) => item.id === mesa.id)?.pedidosAtivosIds
    await waitFor(() => expect(idsDaMesa()).toHaveLength(1))

    const vazia = await act(() => result.current.abrir.mutateAsync({ mesaId: mesa.id }))
    await waitFor(() => expect(idsDaMesa()).toHaveLength(2))

    await act(() => result.current.descartar.mutateAsync(vazia.id))
    await waitFor(() => expect(idsDaMesa()).toHaveLength(1))
  })
})
