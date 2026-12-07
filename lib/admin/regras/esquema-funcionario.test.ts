import { describe, expect, it } from "vitest"
import { esquemaFuncionario } from "./esquema-funcionario"

const VALIDO = {
  nome: "Ana Souza",
  telefone: "(12) 99111-2233",
  email: "ana@loja.com",
  rolesIds: ["caixa"],
  todasAsFiliais: false,
  filiaisIds: ["pizzaria-centro"],
  ativo: true,
}

const erros = (valor: unknown) => {
  const resultado = esquemaFuncionario.safeParse(valor)
  return resultado.success ? [] : resultado.error.issues.map((erro) => erro.message)
}

describe("esquemaFuncionario", () => {
  it("aceita um funcionário completo e deixa o telefone só com dígitos", () => {
    expect(esquemaFuncionario.parse(VALIDO)).toEqual({ ...VALIDO, telefone: "12991112233" })
  })

  it("pede o nome", () => {
    expect(erros({ ...VALIDO, nome: " " })).toEqual(["Informe o nome do funcionário."])
  })

  it("pede um telefone com DDD", () => {
    expect(erros({ ...VALIDO, telefone: "991" })).toEqual(["Informe o telefone com DDD."])
  })

  it("pede um e-mail válido", () => {
    expect(erros({ ...VALIDO, email: "ana" })).toEqual(["Informe um e-mail válido."])
  })

  it("pede ao menos um perfil", () => {
    expect(erros({ ...VALIDO, rolesIds: [] })).toEqual(["Escolha ao menos um perfil."])
  })

  it("sem todas as filiais, pede ao menos uma filial", () => {
    expect(erros({ ...VALIDO, filiaisIds: [] })).toEqual([
      "Escolha ao menos uma filial ou marque todas.",
    ])
  })

  it("com todas as filiais, não precisa escolher nenhuma", () => {
    expect(erros({ ...VALIDO, todasAsFiliais: true, filiaisIds: [] })).toEqual([])
  })
})
