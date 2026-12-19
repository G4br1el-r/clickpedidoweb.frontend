import { beforeEach, describe, expect, test } from "vitest"
import { useAvisosVistos } from "./avisos-vistos"

beforeEach(() => {
  localStorage.clear()
  useAvisosVistos.setState(useAvisosVistos.getInitialState(), true)
})

describe("useAvisosVistos", () => {
  test("começa sem nenhum aviso visto", () => {
    expect(useAvisosVistos.getState().vistos).toEqual([])
  })

  test("marcar guarda só os avisos de agora, e os antigos saem", () => {
    useAvisosVistos.getState().marcar(["atrasados:2 pedidos atrasados"])
    useAvisosVistos.getState().marcar(["atrasados:3 pedidos atrasados", "lotes:1 lote vencendo"])
    expect(useAvisosVistos.getState().vistos).toEqual([
      "atrasados:3 pedidos atrasados",
      "lotes:1 lote vencendo",
    ])
  })

  test("fica guardado neste navegador", async () => {
    useAvisosVistos.getState().marcar(["lotes:1 lote vencendo"])
    const salvo = localStorage.getItem("clickpedido-admin-avisos")
    useAvisosVistos.setState(useAvisosVistos.getInitialState(), true)
    expect(useAvisosVistos.getState().vistos).toEqual([])
    localStorage.setItem("clickpedido-admin-avisos", salvo ?? "")
    await useAvisosVistos.persist.rehydrate()
    expect(useAvisosVistos.getState().vistos).toEqual(["lotes:1 lote vencendo"])
  })
})
