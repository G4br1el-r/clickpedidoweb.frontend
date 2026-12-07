import { describe, expect, it } from "vitest"
import {
  filialDoLote,
  linhaBloqueadaPeloLote,
  linhasDoLote,
  selecionadosDoLote,
} from "./selecao-de-uma-filial"

const linhas = [
  { id: "1", filialId: "centro" },
  { id: "2", filialId: "centro" },
  { id: "1", filialId: "zona-sul" },
  { id: "2", filialId: "zona-sul" },
]

describe("filialDoLote", () => {
  it("sem marcados, nenhuma filial manda", () => {
    expect(filialDoLote(linhas, new Set())).toBeUndefined()
  })

  it("é a filial da primeira linha marcada, pela chave com a filial", () => {
    expect(filialDoLote(linhas, new Set(["zona-sul:1"]))).toBe("zona-sul")
    expect(filialDoLote(linhas, new Set(["centro:2"]))).toBe("centro")
  })

  it("marca que não está nas linhas visíveis não conta", () => {
    expect(filialDoLote(linhas, new Set(["burger:1"]))).toBeUndefined()
  })

  it("linhas sem filial nunca definem uma filial", () => {
    expect(filialDoLote([{ id: "1" }], new Set([":1"]))).toBeUndefined()
  })
})

describe("linhaBloqueadaPeloLote", () => {
  it("com marcação numa filial, as linhas de outra ficam bloqueadas", () => {
    const marcados = new Set(["centro:1"])
    expect(linhaBloqueadaPeloLote(linhas, marcados, linhas[1])).toBe(false)
    expect(linhaBloqueadaPeloLote(linhas, marcados, linhas[2])).toBe(true)
  })

  it("sem marcação, nada fica bloqueado", () => {
    expect(linhaBloqueadaPeloLote(linhas, new Set(), linhas[3])).toBe(false)
  })
})

describe("linhasDoLote", () => {
  it("sem marcação, são as linhas da primeira filial exibida", () => {
    expect(linhasDoLote(linhas, new Set())).toEqual([linhas[0], linhas[1]])
  })

  it("com marcação, são as linhas da filial marcada", () => {
    expect(linhasDoLote(linhas, new Set(["zona-sul:2"]))).toEqual([linhas[2], linhas[3]])
  })

  it("sem linhas, é vazio", () => {
    expect(linhasDoLote([], new Set())).toEqual([])
  })
})

describe("selecionadosDoLote", () => {
  it("devolve só as marcadas visíveis da filial do lote, na ordem da lista", () => {
    const marcados = new Set(["zona-sul:2", "zona-sul:1", "centro:1", "burger:9"])
    expect(selecionadosDoLote(linhas, marcados)).toEqual([linhas[0]])
  })

  it("o mesmo id em outra filial não conta como marcado", () => {
    expect(selecionadosDoLote(linhas, new Set(["zona-sul:1"]))).toEqual([linhas[2]])
  })

  it("sem marcação, é vazio", () => {
    expect(selecionadosDoLote(linhas, new Set())).toEqual([])
  })
})
