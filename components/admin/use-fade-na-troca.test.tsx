import { act, render } from "@testing-library/react"
import { useRef } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { DURACAO_DO_FADE_EM_MS, useFadeNaTroca } from "./use-fade-na-troca"

function Area({ chave }: { chave: string }) {
  const area = useRef<HTMLDivElement>(null)
  useFadeNaTroca(area, chave)
  return <div ref={area} data-testid="area" />
}

const animar = vi.fn()

beforeEach(() => {
  animar.mockClear()
  Object.defineProperty(Element.prototype, "animate", { value: animar, configurable: true })
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate")
})

function simularMovimentoReduzido(reduzido: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (consulta) => ({ matches: reduzido, media: consulta }) as MediaQueryList,
  )
}

describe("useFadeNaTroca", () => {
  test("na primeira pintura não anima", () => {
    simularMovimentoReduzido(false)
    render(<Area chave="a" />)

    expect(animar).not.toHaveBeenCalled()
  })

  test("quando a chave muda, o conteúdo entra com um fade curto só de opacidade", () => {
    simularMovimentoReduzido(false)
    const { rerender } = render(<Area chave="a" />)

    act(() => rerender(<Area chave="b" />))

    expect(animar).toHaveBeenCalledTimes(1)
    const [quadros, opcoes] = animar.mock.calls[0]
    expect(quadros).toEqual([{ opacity: 0.4 }, { opacity: 1 }])
    expect(opcoes).toMatchObject({ duration: DURACAO_DO_FADE_EM_MS })
    expect(DURACAO_DO_FADE_EM_MS).toBe(150)
  })

  test("com a mesma chave não anima de novo", () => {
    simularMovimentoReduzido(false)
    const { rerender } = render(<Area chave="a" />)

    rerender(<Area chave="a" />)

    expect(animar).not.toHaveBeenCalled()
  })

  test("com movimento reduzido não anima", () => {
    simularMovimentoReduzido(true)
    const { rerender } = render(<Area chave="a" />)

    rerender(<Area chave="b" />)

    expect(animar).not.toHaveBeenCalled()
  })
})
