import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { useFilialAtual, useFilialCarregada } from "./filial-atual"

const CHAVE = "clickpedido-admin-filial"

beforeEach(() => {
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

describe("useFilialAtual", () => {
  it("começa em todas as filiais", () => {
    expect(useFilialAtual.getState().escolha).toBe("todas")
  })

  it("guarda a filial escolhida neste navegador", () => {
    useFilialAtual.getState().escolher("pizzaria-zona-sul")

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul")
    expect(JSON.parse(localStorage.getItem(CHAVE) ?? "{}").state).toEqual({
      escolha: "pizzaria-zona-sul",
    })
  })

  it("recupera a escolha guardada ao reidratar", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { escolha: "pizzaria-burger-house" }, version: 1 }),
    )

    await useFilialAtual.persist.rehydrate()

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-burger-house")
  })

  it("valor guardado que não é texto volta a todas", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ state: { escolha: 42 }, version: 1 }))

    await useFilialAtual.persist.rehydrate()

    expect(useFilialAtual.getState().escolha).toBe("todas")
  })

  it("marca como hidratado e a carga acontece uma vez só", async () => {
    expect(useFilialAtual.getState().hidratado).toBe(false)

    renderHook(() => useFilialCarregada())

    await waitFor(() => expect(useFilialAtual.getState().hidratado).toBe(true))
    act(() => useFilialAtual.getState().escolher("pizzaria-centro"))
    renderHook(() => useFilialCarregada())
    expect(useFilialAtual.getState().escolha).toBe("pizzaria-centro")
  })
})
