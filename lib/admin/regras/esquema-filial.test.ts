import { describe, expect, it } from "vitest"
import { esquemaFilial } from "./esquema-filial"

const VALIDA = {
  nome: "Zona Norte",
  modo: "variacao" as const,
  segmento: "pizzaria" as const,
  endereco: "Rua das Palmeiras, 50",
  telefone: "(12) 99111-2233",
  taxaEntregaPadrao: 7,
}

const erros = (valor: unknown) => {
  const resultado = esquemaFilial.safeParse(valor)
  return resultado.success ? [] : resultado.error.issues.map((erro) => erro.message)
}

describe("esquemaFilial", () => {
  it("aceita uma filial completa e limpa o telefone para só dígitos", () => {
    const resultado = esquemaFilial.parse(VALIDA)

    expect(resultado).toEqual({ ...VALIDA, telefone: "12991112233" })
  })

  it("pede o nome", () => {
    expect(erros({ ...VALIDA, nome: "   " })).toEqual(["Informe o nome da filial."])
  })

  it("limita o nome a 60 caracteres", () => {
    expect(erros({ ...VALIDA, nome: "a".repeat(61) })).toEqual(["Até 60 caracteres."])
  })

  it("pede o endereço", () => {
    expect(erros({ ...VALIDA, endereco: "" })).toEqual(["Informe o endereço da filial."])
  })

  it("pede um telefone com DDD", () => {
    expect(erros({ ...VALIDA, telefone: "99111" })).toEqual(["Informe o telefone com DDD."])
  })

  it("a taxa não pode ser negativa", () => {
    expect(erros({ ...VALIDA, taxaEntregaPadrao: -1 })).toEqual(["A taxa não pode ser negativa."])
  })

  it("só aceita um segmento do painel e um modo conhecido", () => {
    expect(erros({ ...VALIDA, segmento: "mercado" })).not.toEqual([])
    expect(erros({ ...VALIDA, modo: "franquia" })).not.toEqual([])
  })
})
