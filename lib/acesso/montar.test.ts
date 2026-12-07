import { describe, expect, it } from "vitest"
import { montarFuncionario, montarRole } from "./montar"
import type { Funcionario, Role } from "./tipos"

const DADOS_DO_FUNCIONARIO = {
  nome: "  Ana Souza ",
  telefone: "12991112233",
  email: "ana@loja.com",
  rolesIds: ["caixa"],
  todasAsFiliais: false,
  filiaisIds: ["pizzaria-centro"],
  ativo: true,
}

const existente: Funcionario = {
  id: "pizzaria-caixa",
  lojaId: "pizzaria",
  nome: "Antigo",
  telefone: "1",
  email: "a@a.com",
  rolesIds: ["gerente"],
  filiaisIds: [],
  todasAsFiliais: true,
  ativo: false,
}

describe("montarFuncionario", () => {
  it("um funcionário novo ganha id da loja e do nome, sem repetir", () => {
    const novo = montarFuncionario("pizzaria", DADOS_DO_FUNCIONARIO, [])

    expect(novo).toEqual({
      id: "pizzaria-ana-souza",
      lojaId: "pizzaria",
      nome: "Ana Souza",
      telefone: "12991112233",
      email: "ana@loja.com",
      rolesIds: ["caixa"],
      filiaisIds: ["pizzaria-centro"],
      todasAsFiliais: false,
      ativo: true,
    })
    expect(montarFuncionario("pizzaria", DADOS_DO_FUNCIONARIO, [novo]).id).toBe(
      "pizzaria-ana-souza-2",
    )
  })

  it("editar mantém o id e a loja", () => {
    const editado = montarFuncionario("pizzaria", DADOS_DO_FUNCIONARIO, [existente], existente)

    expect(editado).toMatchObject({ id: "pizzaria-caixa", lojaId: "pizzaria", nome: "Ana Souza" })
  })

  it("com todas as filiais, a lista de filiais fica vazia", () => {
    const todas = montarFuncionario(
      "pizzaria",
      { ...DADOS_DO_FUNCIONARIO, todasAsFiliais: true, filiaisIds: ["pizzaria-centro"] },
      [],
    )

    expect(todas.filiaisIds).toEqual([])
    expect(todas.todasAsFiliais).toBe(true)
  })
})

describe("montarRole", () => {
  const dados = {
    nome: " Ver financeiro ",
    descricao: " Só olha ",
    permissoes: { "aba:financeiro": ["editar" as const, "ver" as const] },
  }

  it("um role novo ganha id do nome, não é protegido e tem as permissões normalizadas", () => {
    expect(montarRole(dados, [])).toEqual({
      id: "ver-financeiro",
      nome: "Ver financeiro",
      descricao: "Só olha",
      protegido: false,
      permissoes: { "aba:financeiro": ["ver"] },
    })
  })

  it("nome repetido ganha número no id", () => {
    const outro: Role = {
      id: "ver-financeiro",
      nome: "x",
      descricao: "",
      protegido: false,
      permissoes: {},
    }

    expect(montarRole(dados, [outro]).id).toBe("ver-financeiro-2")
  })

  it("editar mantém o id e o protegido", () => {
    const antigo: Role = {
      id: "caixa",
      nome: "Caixa",
      descricao: "",
      protegido: false,
      permissoes: {},
    }

    expect(montarRole(dados, [antigo], antigo)).toMatchObject({ id: "caixa", protegido: false })
  })
})
