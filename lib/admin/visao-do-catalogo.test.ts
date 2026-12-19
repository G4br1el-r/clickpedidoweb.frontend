import { beforeEach, describe, expect, test } from "vitest"
import { useVisaoDoCatalogo } from "./visao-do-catalogo"

beforeEach(() => {
  localStorage.clear()
  useVisaoDoCatalogo.setState(useVisaoDoCatalogo.getInitialState(), true)
})

describe("useVisaoDoCatalogo", () => {
  test("começa em cards", () => {
    expect(useVisaoDoCatalogo.getState().visao).toBe("cards")
  })

  test("a escolha fica guardada neste aparelho", async () => {
    useVisaoDoCatalogo.getState().escolher("lista")

    expect(JSON.parse(localStorage.getItem("clickpedido-admin-visao-do-catalogo") ?? "{}")).toEqual(
      {
        state: { visao: "lista" },
        version: 1,
      },
    )
  })

  test("ao voltar, a visão escolhida é restaurada", async () => {
    localStorage.setItem(
      "clickpedido-admin-visao-do-catalogo",
      JSON.stringify({ state: { visao: "lista" }, version: 1 }),
    )

    await useVisaoDoCatalogo.persist.rehydrate()

    expect(useVisaoDoCatalogo.getState().visao).toBe("lista")
  })
})
