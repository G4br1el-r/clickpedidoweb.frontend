import { describe, expect, it } from "vitest"
import { chaveDaLinha } from "./chave-de-linha"

describe("chaveDaLinha", () => {
  it("junta a filial e o id, para ids iguais de filiais diferentes não colidirem", () => {
    expect(chaveDaLinha({ id: 7, filialId: "centro" })).toBe("centro:7")
    expect(chaveDaLinha({ id: 7, filialId: "zona-sul" })).toBe("zona-sul:7")
  })

  it("aceita id de texto", () => {
    expect(chaveDaLinha({ id: "mesa-1", filialId: "centro" })).toBe("centro:mesa-1")
  })

  it("sem filial, usa só o id", () => {
    expect(chaveDaLinha({ id: 7 })).toBe(":7")
  })
})
