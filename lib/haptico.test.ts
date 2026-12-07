import { afterEach, describe, expect, test, vi } from "vitest"
import { vibrar } from "./haptico"

const DURACAO_PADRAO_MS = 8
const DURACAO_LONGA_MS = 20

function simularNavegador(vibrate: unknown, userActivation?: { hasBeenActive: boolean }) {
  vi.stubGlobal("navigator", { vibrate, userActivation })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("vibrar", () => {
  test("vibra depois que a pessoa já interagiu com a página", () => {
    const vibrate = vi.fn()
    simularNavegador(vibrate, { hasBeenActive: true })
    vibrar()
    expect(vibrate).toHaveBeenCalledWith(DURACAO_PADRAO_MS)
  })

  test("aceita uma duração própria", () => {
    const vibrate = vi.fn()
    simularNavegador(vibrate, { hasBeenActive: true })
    vibrar(DURACAO_LONGA_MS)
    expect(vibrate).toHaveBeenCalledWith(DURACAO_LONGA_MS)
  })

  test("antes de qualquer interação, não vibra: o navegador bloquearia e logaria erro", () => {
    const vibrate = vi.fn()
    simularNavegador(vibrate, { hasBeenActive: false })
    vibrar()
    expect(vibrate).not.toHaveBeenCalled()
  })

  test("sem o recurso no aparelho, não faz nada", () => {
    simularNavegador(undefined, { hasBeenActive: true })
    expect(() => vibrar()).not.toThrow()
  })

  test("se o navegador recusar, o erro não escapa", () => {
    simularNavegador(
      () => {
        throw new Error("bloqueado")
      },
      { hasBeenActive: true },
    )
    expect(() => vibrar()).not.toThrow()
  })
})
