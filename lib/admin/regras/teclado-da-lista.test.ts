import { describe, expect, test } from "vitest"
import { JANELA_DO_ATALHO_EM_MS } from "../atalhos"
import { acaoDaTecla, linhaVizinha } from "./teclado-da-lista"

const AGORA = 10_000

describe("acaoDaTecla", () => {
  test("cada tecla da lista vira uma ação", () => {
    const acoes = ["j", "k", "x", "Enter", "a", "f", "J"].map((tecla) =>
      acaoDaTecla({ tecla, agora: AGORA, gApertadoEm: null }),
    )
    expect(acoes).toEqual([
      "proximo",
      "anterior",
      "marcar",
      "abrir",
      "avancar",
      "filtros",
      "proximo",
    ])
  })

  test("outras teclas não fazem nada", () => {
    expect(acaoDaTecla({ tecla: "z", agora: AGORA, gApertadoEm: null })).toBeNull()
  })

  test("logo depois do g, a tecla é do atalho de ir para outra tela", () => {
    expect(acaoDaTecla({ tecla: "f", agora: AGORA, gApertadoEm: AGORA - 300 })).toBeNull()
    expect(
      acaoDaTecla({ tecla: "f", agora: AGORA, gApertadoEm: AGORA - JANELA_DO_ATALHO_EM_MS - 1 }),
    ).toBe("filtros")
  })
})

describe("linhaVizinha", () => {
  test("sem linha escolhida, descer começa pela primeira e subir pela última", () => {
    expect(linhaVizinha(null, 5, "proximo")).toBe(0)
    expect(linhaVizinha(null, 5, "anterior")).toBe(4)
  })

  test("anda uma linha e para nas pontas", () => {
    expect(linhaVizinha(2, 5, "proximo")).toBe(3)
    expect(linhaVizinha(4, 5, "proximo")).toBe(4)
    expect(linhaVizinha(0, 5, "anterior")).toBe(0)
  })

  test("lista vazia não tem linha", () => {
    expect(linhaVizinha(null, 0, "proximo")).toBeNull()
  })
})
