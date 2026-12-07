import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RECUSA_INLINE_EM_MS, useRecusaInline } from "./use-recusa-inline"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("useRecusaInline", () => {
  it("começa sem mensagem", () => {
    const { result } = renderHook(() => useRecusaInline())

    expect(result.current.mensagem).toBeNull()
  })

  it("mostra a mensagem recusada e a tira depois de um tempo", () => {
    const { result } = renderHook(() => useRecusaInline())

    act(() => result.current.mostrar("Precisa de uma ativa."))
    expect(result.current.mensagem).toBe("Precisa de uma ativa.")

    act(() => vi.advanceTimersByTime(RECUSA_INLINE_EM_MS))
    expect(result.current.mensagem).toBeNull()
  })

  it("uma nova recusa reinicia a contagem", () => {
    const { result } = renderHook(() => useRecusaInline())

    act(() => result.current.mostrar("A"))
    act(() => vi.advanceTimersByTime(RECUSA_INLINE_EM_MS - 1))
    act(() => result.current.mostrar("B"))
    act(() => vi.advanceTimersByTime(RECUSA_INLINE_EM_MS - 1))

    expect(result.current.mensagem).toBe("B")
  })

  it("limpar tira a mensagem na hora", () => {
    const { result } = renderHook(() => useRecusaInline())
    act(() => result.current.mostrar("A"))

    act(() => result.current.limpar())

    expect(result.current.mensagem).toBeNull()
  })
})
