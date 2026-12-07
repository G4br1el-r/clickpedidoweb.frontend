import { describe, expect, test } from "vitest"
import { contarAdicoesSeguidas, JANELA_DE_ADICOES_MS, tituloDaAdicao } from "./aviso-adicao"

describe("contarAdicoesSeguidas", () => {
  test("a primeira adição conta um", () => {
    expect(contarAdicoesSeguidas(null, "a", 1000)).toEqual({
      produtoId: "a",
      contagem: 1,
      em: 1000,
    })
  })

  test("o mesmo produto dentro da janela soma", () => {
    const anterior = { produtoId: "a", contagem: 2, em: 1000 }
    expect(contarAdicoesSeguidas(anterior, "a", 1000 + JANELA_DE_ADICOES_MS - 1).contagem).toBe(3)
  })

  test("passada a janela, recomeça em um", () => {
    const anterior = { produtoId: "a", contagem: 2, em: 1000 }
    expect(contarAdicoesSeguidas(anterior, "a", 1000 + JANELA_DE_ADICOES_MS + 1).contagem).toBe(1)
  })

  test("outro produto recomeça em um", () => {
    const anterior = { produtoId: "a", contagem: 2, em: 1000 }
    expect(contarAdicoesSeguidas(anterior, "b", 1001).contagem).toBe(1)
  })
})

describe("tituloDaAdicao", () => {
  test("uma unidade só diz o nome", () => {
    expect(tituloDaAdicao("Calabresa", 1)).toBe("Calabresa adicionado")
  })

  test("com várias seguidas, mostra a contagem", () => {
    expect(tituloDaAdicao("Calabresa", 3)).toBe("Calabresa adicionado · 3×")
  })
})
