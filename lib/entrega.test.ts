import { describe, expect, test } from "vitest"
import { faixaDaEntrega } from "./entrega"

describe("faixaDaEntrega", () => {
  test("com taxas diferentes, mostra do menor ao maior valor", () => {
    expect(
      faixaDaEntrega([
        { nome: "A", taxa: 9 },
        { nome: "B", taxa: 6 },
        { nome: "C", taxa: 12 },
      ]),
    ).toBe("R$\u00a06,00 a R$\u00a012,00, conforme o bairro")
  })

  test("com a mesma taxa em todos, mostra um valor só", () => {
    expect(
      faixaDaEntrega([
        { nome: "A", taxa: 5 },
        { nome: "B", taxa: 5 },
      ]),
    ).toBe("R$\u00a05,00")
  })

  test("sem taxa, diz que é grátis", () => {
    expect(faixaDaEntrega([{ nome: "A", taxa: 0 }])).toBe("Grátis")
  })

  test("sem bairros, devolve nada", () => {
    expect(faixaDaEntrega([])).toBeNull()
  })
})
