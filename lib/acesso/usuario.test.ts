import { describe, expect, it } from "vitest"
import type { Funcionario } from "./tipos"
import { ID_DO_ROLE_DONO } from "./trava"
import { usuarioDaLoja } from "./usuario"

const pessoa = (id: string, mudancas: Partial<Funcionario> = {}): Funcionario => ({
  id,
  lojaId: "pizzaria",
  nome: id,
  telefone: "",
  email: "",
  rolesIds: [],
  filiaisIds: [],
  todasAsFiliais: false,
  ativo: true,
  ...mudancas,
})

const DONA = pessoa("dona", { rolesIds: [ID_DO_ROLE_DONO] })
const CAIXA = pessoa("caixa", { rolesIds: ["caixa"] })
const DONO_DA_ADEGA = pessoa("dono-adega", { lojaId: "adega", rolesIds: [ID_DO_ROLE_DONO] })
const TODOS = [CAIXA, DONA, DONO_DA_ADEGA]

describe("usuarioDaLoja", () => {
  it("usa o funcionário escolhido quando ele é da loja e está ativo", () => {
    expect(usuarioDaLoja(TODOS, "pizzaria", "caixa")).toEqual(CAIXA)
  })

  it("sem escolha, usa o Dono da loja", () => {
    expect(usuarioDaLoja(TODOS, "pizzaria", null)).toEqual(DONA)
    expect(usuarioDaLoja(TODOS, "adega", null)).toEqual(DONO_DA_ADEGA)
  })

  it("escolha de outra loja ou que não existe volta para o Dono", () => {
    expect(usuarioDaLoja(TODOS, "pizzaria", "dono-adega")).toEqual(DONA)
    expect(usuarioDaLoja(TODOS, "pizzaria", "sumiu")).toEqual(DONA)
  })

  it("escolha de funcionário inativo volta para o Dono", () => {
    const inativo = pessoa("caixa", { rolesIds: ["caixa"], ativo: false })

    expect(usuarioDaLoja([inativo, DONA], "pizzaria", "caixa")).toEqual(DONA)
  })

  it("sem Dono ativo, usa o primeiro funcionário ativo", () => {
    expect(usuarioDaLoja([CAIXA], "pizzaria", null)).toEqual(CAIXA)
  })

  it("loja sem funcionário ativo não tem usuário", () => {
    expect(usuarioDaLoja([DONO_DA_ADEGA], "pizzaria", null)).toBeNull()
    expect(usuarioDaLoja([], "pizzaria", null)).toBeNull()
  })
})
