import { describe, expect, it } from "vitest"
import { semFilial } from "./sem-filial"

describe("semFilial", () => {
  it("tira a marca da filial e mantém o resto", () => {
    expect(semFilial({ id: "moto-1", nome: "Diego", filialId: "centro" })).toEqual({
      id: "moto-1",
      nome: "Diego",
    })
  })

  it("não mexe no original", () => {
    const original = { id: "a", filialId: "centro" }
    semFilial(original)
    expect(original).toEqual({ id: "a", filialId: "centro" })
  })

  it("sem filial, devolve o mesmo conteúdo", () => {
    const item: { id: string; filialId?: string } = { id: "a" }
    expect(semFilial(item)).toEqual({ id: "a" })
  })
})
