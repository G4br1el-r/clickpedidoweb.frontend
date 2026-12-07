import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { clear } from "idb-keyval"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { MENSAGEM_SEM_FILIAL } from "@/lib/filiais/escopo"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useFilialAtual } from "../filial-atual"
import { useSegmentoAtual } from "../segmento-atual"
import {
  reiniciarServidores,
  servidorDa,
  useAvancarPedido,
  useLoja,
  useMotoboys,
  usePedido,
  usePedidos,
  useSimularPedido,
} from "./consultas"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const BURGER = "pizzaria-burger-house"

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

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
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("leitura por filial", () => {
  test("consolidado, os pedidos de todas as filiais vêm marcados com a filial de origem", async () => {
    const { result } = renderHook(() => usePedidos(), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data).toBeDefined(), { timeout: 15_000 })
    const origens = new Set(result.current.data?.map((pedido) => pedido.filialId))
    expect(origens).toEqual(new Set([CENTRO, ZONA_SUL, BURGER]))
  }, 20_000)

  test("com uma filial escolhida, vêm só os pedidos dela", async () => {
    useFilialAtual.getState().escolher(ZONA_SUL)
    const { result } = renderHook(() => usePedidos(), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data).toBeDefined(), { timeout: 15_000 })
    expect(new Set(result.current.data?.map((pedido) => pedido.filialId))).toEqual(
      new Set([ZONA_SUL]),
    )
    const daBase = await servidorDa(filial(ZONA_SUL)).pedidos.listar()
    expect(result.current.data?.length).toBe(daBase.length)
  }, 20_000)

  test("trocar a filial troca os pedidos mostrados", async () => {
    const { result } = renderHook(() => usePedidos(), { wrapper: envolver() })
    await waitFor(() => expect(result.current.data).toBeDefined(), { timeout: 15_000 })
    const todos = result.current.data?.length ?? 0

    act(() => useFilialAtual.getState().escolher(BURGER))

    await waitFor(
      () => {
        expect(result.current.data).toBeDefined()
        expect(new Set(result.current.data?.map((pedido) => pedido.filialId))).toEqual(
          new Set([BURGER]),
        )
      },
      { timeout: 15_000 },
    )
    expect(result.current.data?.length).toBeLessThan(todos)
  }, 30_000)

  test("a loja lida é a da filial escolhida", async () => {
    useFilialAtual.getState().escolher(BURGER)

    const { result } = renderHook(() => useLoja(), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data?.nome).toBe("Burger House"))
  })

  test("consolidado, a loja de referência é a da matriz", async () => {
    const { result } = renderHook(() => useLoja(), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data?.nome).toBe("Casa da Pizza"))
  })

  test("uma filial indicada é lida mesmo com o painel consolidado", async () => {
    const { result } = renderHook(() => useLoja(BURGER), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data?.nome).toBe("Burger House"))
  })

  test("os motoboys de cada filial vêm marcados com a filial", async () => {
    const { result } = renderHook(() => useMotoboys(), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data).toBeDefined())
    const daBurger = result.current.data?.filter((motoboy) => motoboy.filialId === BURGER)
    expect(daBurger?.map((motoboy) => motoboy.nome)).toEqual(["Rafael Cardoso", "Thiago Mendes"])
  })
})

describe("gravação por filial", () => {
  test("consolidado e sem indicar a filial, avançar um pedido é recusado", async () => {
    const { result } = renderHook(() => useAvancarPedido(), { wrapper: envolver() })

    await act(async () => {
      await expect(result.current.mutateAsync({ id: 1, de: "recebido" })).rejects.toThrow(
        MENSAGEM_SEM_FILIAL,
      )
    })
  })

  test("avançar com a filial indicada muda o pedido só naquela filial", async () => {
    const zonaSul = servidorDa(filial(ZONA_SUL))
    const centro = servidorDa(filial(CENTRO))
    const [alvo] = await zonaSul.pedidos.listar({ status: ["recebido"] })
    const nocentroAntes = (await centro.pedidos.buscar(alvo.id))?.status
    const { result } = renderHook(() => useAvancarPedido(), { wrapper: envolver() })

    await act(async () => {
      await result.current.mutateAsync({ id: alvo.id, de: alvo.status, filialId: ZONA_SUL })
    })

    expect((await zonaSul.pedidos.buscar(alvo.id))?.status).not.toBe("recebido")
    expect((await centro.pedidos.buscar(alvo.id))?.status).toBe(nocentroAntes)
  })

  test("com uma filial escolhida, avançar não precisa indicar a filial", async () => {
    useFilialAtual.getState().escolher(ZONA_SUL)
    const zonaSul = servidorDa(filial(ZONA_SUL))
    const [alvo] = await zonaSul.pedidos.listar({ status: ["recebido"] })
    const { result } = renderHook(() => useAvancarPedido(), { wrapper: envolver() })

    await act(async () => {
      await result.current.mutateAsync({ id: alvo.id, de: alvo.status })
    })

    expect((await zonaSul.pedidos.buscar(alvo.id))?.status).not.toBe("recebido")
  })

  test("a lista de pedidos mostrada acompanha o avanço na filial certa", async () => {
    const { result } = renderHook(() => ({ pedidos: usePedidos(), avancar: useAvancarPedido() }), {
      wrapper: envolver(),
    })
    await waitFor(() => expect(result.current.pedidos.data).toBeDefined(), { timeout: 15_000 })
    const alvo = result.current.pedidos.data?.find(
      (pedido) => pedido.filialId === ZONA_SUL && pedido.status === "recebido",
    )
    expect(alvo).toBeDefined()

    await act(async () => {
      await result.current.avancar.mutateAsync({
        id: alvo?.id ?? 0,
        de: "recebido",
        filialId: ZONA_SUL,
      })
    })

    await waitFor(() => {
      const atual = result.current.pedidos.data?.find(
        (pedido) => pedido.filialId === ZONA_SUL && pedido.id === alvo?.id,
      )
      expect(atual?.status).not.toBe("recebido")
    })
  }, 30_000)

  test("simular um pedido numa filial só aumenta os pedidos dela", async () => {
    const burger = servidorDa(filial(BURGER))
    const antes = (await burger.pedidos.listar()).length
    const { result } = renderHook(() => useSimularPedido(BURGER), { wrapper: envolver() })

    await act(async () => {
      await result.current.mutateAsync()
    })

    expect((await burger.pedidos.listar()).length).toBe(antes + 1)
  })

  test("ver um pedido pede a filial dele quando o painel está consolidado", async () => {
    const [alvo] = await servidorDa(filial(BURGER)).pedidos.listar()
    const { result } = renderHook(() => usePedido(alvo.id, BURGER), { wrapper: envolver() })

    await waitFor(() => expect(result.current.data?.id).toBe(alvo.id))
  })
})
