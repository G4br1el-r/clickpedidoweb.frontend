import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { useUsuarioAtual, useUsuarioCarregado } from "./usuario-atual"

const CHAVE = "clickpedido-admin-usuario"

beforeEach(() => {
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("useUsuarioAtual", () => {
  it("começa sem escolha, que significa o Dono da loja", () => {
    expect(useUsuarioAtual.getState().funcionarioId).toBeNull()
  })

  it("guarda o funcionário escolhido neste navegador", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    expect(useUsuarioAtual.getState().funcionarioId).toBe("pizzaria-caixa")
    expect(JSON.parse(localStorage.getItem(CHAVE) ?? "{}").state).toEqual({
      funcionarioId: "pizzaria-caixa",
    })
  })

  it("voltar para o Dono guarda sem escolha", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    useUsuarioAtual.getState().escolher(null)

    expect(useUsuarioAtual.getState().funcionarioId).toBeNull()
  })

  it("recupera a escolha guardada ao reidratar", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { funcionarioId: "adega-gerente" }, version: 1 }),
    )

    await useUsuarioAtual.persist.rehydrate()

    expect(useUsuarioAtual.getState().funcionarioId).toBe("adega-gerente")
  })

  it("valor guardado que não é texto volta para sem escolha", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ state: { funcionarioId: 42 }, version: 1 }))

    await useUsuarioAtual.persist.rehydrate()

    expect(useUsuarioAtual.getState().funcionarioId).toBeNull()
  })

  it("marca como hidratado e a carga acontece uma vez só", async () => {
    expect(useUsuarioAtual.getState().hidratado).toBe(false)

    renderHook(() => useUsuarioCarregado())

    await waitFor(() => expect(useUsuarioAtual.getState().hidratado).toBe(true))
    act(() => useUsuarioAtual.getState().escolher("pizzaria-caixa"))
    renderHook(() => useUsuarioCarregado())
    expect(useUsuarioAtual.getState().funcionarioId).toBe("pizzaria-caixa")
  })
})
