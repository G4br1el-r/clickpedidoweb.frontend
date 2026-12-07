import { act, render, renderHook, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { pedidoDeTeste as pedido } from "@/lib/admin/regras/pedidos-de-teste"
import { AoVivoRadar, useAvisosAoVivo } from "./ao-vivo"

const aviso = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }))
vi.mock("sonner", () => ({ toast: aviso }))

const AGORA = new Date(2026, 10, 13, 20, 30)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(AGORA)
  aviso.error.mockClear()
  aviso.info.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("AoVivoRadar", () => {
  test("parado, é o ponto verde com o texto e nenhum movimento", () => {
    render(<AoVivoRadar sincronizando={false}>Ao vivo, desde a abertura</AoVivoRadar>)
    expect(screen.getByText("Ao vivo, desde a abertura")).toBeInTheDocument()
    expect(screen.queryByTestId("carregador-radar")).not.toBeInTheDocument()
  })

  test("enquanto confere os pedidos, o radar emite as ondas e avisa o leitor de tela", () => {
    render(<AoVivoRadar sincronizando>Ao vivo, desde a abertura</AoVivoRadar>)
    expect(screen.getByRole("status", { name: "Atualizando ao vivo" })).toBeInTheDocument()
    expect(screen.getByTestId("carregador-radar")).toBeInTheDocument()
    expect(screen.getByText("Ao vivo, desde a abertura")).toBeInTheDocument()
  })

  test("o texto continua o mesmo nos dois estados", () => {
    const { rerender } = render(<AoVivoRadar sincronizando={false}>Ao vivo</AoVivoRadar>)
    rerender(<AoVivoRadar sincronizando>Ao vivo</AoVivoRadar>)
    expect(screen.getByText("Ao vivo")).toBeInTheDocument()
  })

  test("diz há quanto tempo os números foram conferidos e vai contando", () => {
    render(
      <AoVivoRadar sincronizando={false} atualizadoEm={AGORA.getTime()}>
        Ao vivo
      </AoVivoRadar>,
    )
    expect(screen.getByText("Atualizado agora")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(15_000)
    })

    expect(screen.getByText("Atualizado há 15 s")).toBeInTheDocument()
  })

  test("sem conferência ainda, não escreve nada sobre atualização", () => {
    render(<AoVivoRadar sincronizando={false}>Ao vivo</AoVivoRadar>)

    expect(screen.queryByText(/Atualizado/)).not.toBeInTheDocument()
  })
})

describe("useAvisosAoVivo", () => {
  const A = pedido(1, new Date(2026, 10, 13, 20, 0), 50)
  const B = pedido(2, new Date(2026, 10, 13, 20, 20), 50)
  type Entrada = Parameters<typeof useAvisosAoVivo>[0]
  const entrada = (mudancas: Partial<Entrada>): Entrada => ({
    pedidos: [A],
    erro: false,
    tentarDeNovo: vi.fn(),
    ativo: true,
    ...mudancas,
  })

  test("não avisa na primeira leitura, só quando entra pedido novo", () => {
    const { rerender } = renderHook((props: Entrada) => useAvisosAoVivo(props), {
      initialProps: entrada({}),
    })
    expect(aviso.info).not.toHaveBeenCalled()

    rerender(entrada({ pedidos: [A, B] }))

    expect(aviso.info).toHaveBeenCalledWith("Pedido novo: #2", expect.anything())
  })

  test("vários pedidos novos viram um aviso só, com a contagem", () => {
    const C = pedido(3, new Date(2026, 10, 13, 20, 25), 50)
    const { rerender } = renderHook((props: Entrada) => useAvisosAoVivo(props), {
      initialProps: entrada({}),
    })

    rerender(entrada({ pedidos: [A, B, C] }))

    expect(aviso.info).toHaveBeenCalledTimes(1)
    expect(aviso.info).toHaveBeenCalledWith("2 pedidos novos", expect.anything())
  })

  test("falha ao atualizar avisa uma vez e oferece tentar de novo", () => {
    const tentarDeNovo = vi.fn()
    const { rerender } = renderHook((props: Entrada) => useAvisosAoVivo(props), {
      initialProps: entrada({ tentarDeNovo }),
    })

    rerender(entrada({ erro: true, tentarDeNovo }))
    rerender(entrada({ erro: true, tentarDeNovo }))

    expect(aviso.error).toHaveBeenCalledTimes(1)
    const [texto, opcoes] = aviso.error.mock.lastCall as [
      string,
      { action: { label: string; onClick: () => void } },
    ]
    expect(texto).toBe("Não deu para atualizar os pedidos")
    expect(opcoes.action.label).toBe("Tentar de novo")
    opcoes.action.onClick()
    expect(tentarDeNovo).toHaveBeenCalledTimes(1)
  })

  test("inativo, não avisa de nada", () => {
    const { rerender } = renderHook((props: Entrada) => useAvisosAoVivo(props), {
      initialProps: entrada({ ativo: false }),
    })

    rerender(entrada({ ativo: false, pedidos: [A, B], erro: true }))

    expect(aviso.info).not.toHaveBeenCalled()
    expect(aviso.error).not.toHaveBeenCalled()
  })
})
