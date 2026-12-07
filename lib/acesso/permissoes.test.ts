import { describe, expect, it } from "vitest"
import {
  normalizarPermissoes,
  permissoesCompletas,
  permissoesDoFuncionario,
  pode,
  somarRoles,
  telasVisiveis,
} from "./permissoes"
import type { Funcionario, Role } from "./tipos"

const role = (id: string, permissoes: Role["permissoes"]): Role => ({
  id,
  nome: id,
  descricao: "",
  protegido: false,
  permissoes,
})

const funcionario = (mudancas: Partial<Funcionario> = {}): Funcionario => ({
  id: "f1",
  lojaId: "pizzaria",
  nome: "Ana",
  telefone: "12991112233",
  email: "ana@loja.com",
  rolesIds: [],
  filiaisIds: [],
  todasAsFiliais: false,
  ativo: true,
  ...mudancas,
})

describe("normalizarPermissoes", () => {
  it("criar, editar e excluir ligam o ver sozinhos", () => {
    expect(normalizarPermissoes({ cardapio: ["editar"] })).toEqual({
      cardapio: ["ver", "editar"],
    })
  })

  it("ordena as ações como ver, criar, editar, excluir e tira as repetidas", () => {
    expect(normalizarPermissoes({ cardapio: ["excluir", "ver", "criar", "criar"] })).toEqual({
      cardapio: ["ver", "criar", "excluir"],
    })
  })

  it("descarta a ação que a tela não tem", () => {
    expect(normalizarPermissoes({ estoque: ["ver", "criar", "excluir"] })).toEqual({
      estoque: ["ver"],
    })
  })

  it("aba só tem ver: o que passar disso é descartado", () => {
    expect(normalizarPermissoes({ "aba:financeiro": ["ver", "editar"] })).toEqual({
      "aba:financeiro": ["ver"],
    })
  })

  it("pedir só uma ação que a tela não tem não libera a tela", () => {
    expect(normalizarPermissoes({ "aba:financeiro": ["editar"] })).toEqual({})
  })

  it("descarta tela que não existe e tela sem nenhuma ação", () => {
    expect(normalizarPermissoes({ inventada: ["ver"], pedidos: [] })).toEqual({})
  })
})

describe("permissoesCompletas", () => {
  it("dá todas as ações de todas as telas", () => {
    const todas = permissoesCompletas()

    expect(todas.cardapio).toEqual(["ver", "criar", "editar", "excluir"])
    expect(todas.estoque).toEqual(["ver", "editar"])
    expect(todas["aba:financeiro"]).toEqual(["ver"])
    expect(todas["config:identidade"]).toEqual(["ver", "editar"])
  })

  it("pode tirar telas, como a Equipe do Gerente", () => {
    const todas = permissoesCompletas(["equipe"])

    expect(todas.equipe).toBeUndefined()
    expect(todas.pedidos).toEqual(["ver", "editar", "excluir"])
  })
})

describe("somarRoles", () => {
  it("une as ações de cada tela entre os roles", () => {
    const soma = somarRoles([
      role("caixa", { pdv: ["ver", "criar"], pedidos: ["ver"] }),
      role("financeiro", { "aba:financeiro": ["ver"], pedidos: ["ver", "editar"] }),
    ])

    expect(soma).toEqual({
      pdv: ["ver", "criar"],
      pedidos: ["ver", "editar"],
      "aba:financeiro": ["ver"],
    })
  })

  it("sem roles, não há permissão", () => {
    expect(somarRoles([])).toEqual({})
  })

  it("um role não tira o que outro deu", () => {
    const soma = somarRoles([
      role("a", { cardapio: ["ver", "editar"] }),
      role("b", { cardapio: ["ver"] }),
    ])

    expect(soma.cardapio).toEqual(["ver", "editar"])
  })
})

describe("permissoesDoFuncionario", () => {
  const roles = [
    role("caixa", { pdv: ["ver", "criar"] }),
    role("cozinha", { cozinha: ["ver", "editar"] }),
  ]

  it("soma só os roles do funcionário", () => {
    const permissoes = permissoesDoFuncionario(
      funcionario({ rolesIds: ["caixa", "cozinha"] }),
      roles,
    )

    expect(permissoes).toEqual({ pdv: ["ver", "criar"], cozinha: ["ver", "editar"] })
  })

  it("ignora role que não existe mais", () => {
    expect(permissoesDoFuncionario(funcionario({ rolesIds: ["apagado", "caixa"] }), roles)).toEqual(
      {
        pdv: ["ver", "criar"],
      },
    )
  })

  it("funcionário inativo não tem permissão", () => {
    expect(
      permissoesDoFuncionario(funcionario({ rolesIds: ["caixa"], ativo: false }), roles),
    ).toEqual({})
  })
})

describe("pode e telasVisiveis", () => {
  const permissoes = { pdv: ["ver", "criar"] as const, pedidos: ["ver"] as const }

  it("pode confere tela e ação", () => {
    const mutaveis = { pdv: ["ver", "criar"], pedidos: ["ver"] } as Role["permissoes"]

    expect(pode(mutaveis, "pdv", "criar")).toBe(true)
    expect(pode(mutaveis, "pdv", "excluir")).toBe(false)
    expect(pode(mutaveis, "pedidos", "editar")).toBe(false)
    expect(pode(mutaveis, "cardapio", "ver")).toBe(false)
    expect(Object.keys(permissoes)).toEqual(["pdv", "pedidos"])
  })

  it("telasVisiveis lista as telas com ver", () => {
    expect(telasVisiveis({ pdv: ["ver", "criar"], pedidos: ["ver"] })).toEqual(["pdv", "pedidos"])
  })
})
