import { describe, expect, test } from "vitest"
import { temMaisAbaixo } from "./borda-de-rolagem"

describe("temMaisAbaixo", () => {
  test("com conteúdo escondido embaixo, o rodapé ganha borda", () => {
    expect(temMaisAbaixo({ scrollTop: 0, clientHeight: 500, scrollHeight: 800 })).toBe(true)
  })

  test("no fim da rolagem, sem borda", () => {
    expect(temMaisAbaixo({ scrollTop: 300, clientHeight: 500, scrollHeight: 800 })).toBe(false)
  })

  test("sem rolagem nenhuma, sem borda", () => {
    expect(temMaisAbaixo({ scrollTop: 0, clientHeight: 500, scrollHeight: 500 })).toBe(false)
  })

  test("uma diferença de subpixel não conta", () => {
    expect(temMaisAbaixo({ scrollTop: 299.5, clientHeight: 500, scrollHeight: 800 })).toBe(false)
  })
})
