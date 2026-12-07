import { describe, expect, it } from "vitest"
import { type Celula, vizinhaDaCelula } from "./grade"

const celulas: Celula[] = [
  { linha: 0, coluna: 0 },
  { linha: 0, coluna: 1 },
  { linha: 0, coluna: 2 },
  { linha: 1, coluna: 0 },
  { linha: 2, coluna: 0 },
  { linha: 2, coluna: 2 },
]

describe("vizinhaDaCelula", () => {
  it("seta para a direita vai à próxima célula da mesma linha", () => {
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 0 }, "ArrowRight")).toEqual({
      linha: 0,
      coluna: 1,
    })
  })

  it("seta para a esquerda no começo da linha não sai da linha", () => {
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 0 }, "ArrowLeft")).toBeNull()
  })

  it("seta para baixo vai à próxima linha que tem célula na mesma coluna, pulando as que não têm", () => {
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 2 }, "ArrowDown")).toEqual({
      linha: 2,
      coluna: 2,
    })
  })

  it("seta para cima faz o caminho de volta", () => {
    expect(vizinhaDaCelula(celulas, { linha: 2, coluna: 2 }, "ArrowUp")).toEqual({
      linha: 0,
      coluna: 2,
    })
  })

  it("na última linha da coluna, seta para baixo não faz nada", () => {
    expect(vizinhaDaCelula(celulas, { linha: 2, coluna: 0 }, "ArrowDown")).toBeNull()
  })

  it("Home e End vão às pontas da linha", () => {
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 1 }, "Home")).toEqual({
      linha: 0,
      coluna: 0,
    })
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 1 }, "End")).toEqual({
      linha: 0,
      coluna: 2,
    })
  })

  it("outras teclas não movem", () => {
    expect(vizinhaDaCelula(celulas, { linha: 0, coluna: 0 }, "a")).toBeNull()
  })
})
