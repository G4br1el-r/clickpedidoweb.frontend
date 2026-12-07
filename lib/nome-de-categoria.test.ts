import { describe, expect, test } from "vitest"
import { nomeDeCategoria } from "./nome-de-categoria"

describe("nomeDeCategoria", () => {
  test.each([
    ["BOVINOS", "Bovinos"],
    ["SUÍNOS & LINGUIÇAS", "Suínos & Linguiças"],
    ["BOVINOS DO DIA A DIA", "Bovinos do Dia a Dia"],
    ["AVES", "Aves"],
  ])("%s vira %s", (entrada, esperado) => {
    expect(nomeDeCategoria(entrada)).toBe(esperado)
  })

  test("nome que o lojista já escreveu em caixa mista fica como está", () => {
    expect(nomeDeCategoria("Pizzas Doces")).toBe("Pizzas Doces")
    expect(nomeDeCategoria("Combos da Casa")).toBe("Combos da Casa")
  })

  test("sigla curta em caixa alta fica como está", () => {
    expect(nomeDeCategoria("PF")).toBe("PF")
  })
})
