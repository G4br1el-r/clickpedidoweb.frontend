import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { useReservarRodape, useRodapeReservado } from "./rodape-reservado"

beforeEach(() => {
  useRodapeReservado.setState(useRodapeReservado.getInitialState(), true)
})

describe("useReservarRodape", () => {
  test("a barra aberta reserva o rodapé e, ao sumir, libera", () => {
    const { rerender, unmount } = renderHook(({ aberta }) => useReservarRodape(aberta), {
      initialProps: { aberta: true },
    })
    expect(useRodapeReservado.getState().reservas).toBe(1)

    rerender({ aberta: false })
    expect(useRodapeReservado.getState().reservas).toBe(0)

    rerender({ aberta: true })
    unmount()
    expect(useRodapeReservado.getState().reservas).toBe(0)
  })

  test("duas barras abertas contam as duas", () => {
    renderHook(() => useReservarRodape(true))
    renderHook(() => useReservarRodape(true))
    expect(useRodapeReservado.getState().reservas).toBe(2)
  })
})
