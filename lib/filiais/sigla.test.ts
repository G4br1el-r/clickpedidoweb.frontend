import { describe, expect, test } from "vitest"
import { siglaDaFilial } from "./sigla"

describe("siglaDaFilial", () => {
  test("nome de duas palavras ou mais vira as iniciais", () => {
    expect(siglaDaFilial("Zona Sul")).toBe("ZS")
    expect(siglaDaFilial("Burger House Centro")).toBe("BHC")
  })

  test("nome de uma palavra só usa as três primeiras letras", () => {
    expect(siglaDaFilial("Centro")).toBe("CEN")
    expect(siglaDaFilial("Sé")).toBe("SÉ")
  })

  test("ignora preposições e espaços sobrando", () => {
    expect(siglaDaFilial("  Vila  da Penha ")).toBe("VP")
  })

  test("nome vazio não tem sigla", () => {
    expect(siglaDaFilial("   ")).toBe("")
  })
})
