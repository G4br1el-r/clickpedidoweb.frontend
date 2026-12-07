import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { useRelogio } from "./use-relogio"

const INICIO = new Date("2026-11-08T21:00:00-03:00").getTime()
const UM_SEGUNDO_MS = 1000
const CINCO_SEGUNDOS_MS = 5000
const TRINTA_SEGUNDOS_MS = 30_000

function mudarVisibilidade(estado: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: estado })
  document.dispatchEvent(new Event("visibilitychange"))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(INICIO)
})

afterEach(() => {
  mudarVisibilidade("visible")
  vi.useRealTimers()
})

describe("useRelogio", () => {
  test("com a aba oculta, acorda uma vez na hora da próxima mudança", () => {
    const { result } = renderHook(() => useRelogio(INICIO + TRINTA_SEGUNDOS_MS))
    act(() => mudarVisibilidade("hidden"))
    act(() => {
      vi.advanceTimersByTime(TRINTA_SEGUNDOS_MS - UM_SEGUNDO_MS)
    })
    expect(result.current).toBe(INICIO)
    act(() => {
      vi.advanceTimersByTime(UM_SEGUNDO_MS)
    })
    expect(result.current).toBe(INICIO + TRINTA_SEGUNDOS_MS)
  })

  test("atualiza a cada segundo", () => {
    const { result } = renderHook(() => useRelogio())
    expect(result.current).toBe(INICIO)
    act(() => {
      vi.advanceTimersByTime(CINCO_SEGUNDOS_MS)
    })
    expect(result.current).toBe(INICIO + CINCO_SEGUNDOS_MS)
  })

  test("com a aba oculta, o relógio para", () => {
    const { result } = renderHook(() => useRelogio())
    act(() => mudarVisibilidade("hidden"))
    act(() => {
      vi.advanceTimersByTime(TRINTA_SEGUNDOS_MS)
    })
    expect(result.current).toBe(INICIO)
  })

  test("ao voltar à aba, recalcula na hora e retoma", () => {
    const { result } = renderHook(() => useRelogio())
    act(() => mudarVisibilidade("hidden"))
    act(() => {
      vi.setSystemTime(INICIO + TRINTA_SEGUNDOS_MS)
      mudarVisibilidade("visible")
    })
    expect(result.current).toBe(INICIO + TRINTA_SEGUNDOS_MS)
    act(() => {
      vi.advanceTimersByTime(UM_SEGUNDO_MS)
    })
    expect(result.current).toBe(INICIO + TRINTA_SEGUNDOS_MS + UM_SEGUNDO_MS)
  })
})
