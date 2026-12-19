import { describe, expect, test } from "vitest"
import { iniciaisDoNome } from "./usuario-do-painel"

describe("iniciaisDoNome", () => {
  test("duas palavras: a primeira letra de cada, em maiúscula", () => {
    expect(iniciaisDoNome("joão silva")).toBe("JS")
  })

  test("nome composto longo: só a primeira e a última palavra", () => {
    expect(iniciaisDoNome("Maria da Conceição Souza")).toBe("MS")
  })

  test("uma palavra só: as duas primeiras letras", () => {
    expect(iniciaisDoNome("Dono")).toBe("DO")
  })

  test("vazio ou só espaços: interrogação", () => {
    expect(iniciaisDoNome("   ")).toBe("?")
  })
})
