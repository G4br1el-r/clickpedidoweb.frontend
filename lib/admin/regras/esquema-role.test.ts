import { describe, expect, it } from "vitest"
import { esquemaRole } from "./esquema-role"

const VALIDO = {
  nome: "Ver financeiro",
  descricao: "Só olha os números",
  permissoes: { "aba:financeiro": ["ver" as const] },
}

const erros = (valor: unknown) => {
  const resultado = esquemaRole.safeParse(valor)
  return resultado.success ? [] : resultado.error.issues.map((erro) => erro.message)
}

describe("esquemaRole", () => {
  it("aceita um perfil completo", () => {
    expect(esquemaRole.parse(VALIDO)).toEqual(VALIDO)
  })

  it("pede o nome e limita em 40 caracteres", () => {
    expect(erros({ ...VALIDO, nome: " " })).toEqual(["Informe o nome do perfil."])
    expect(erros({ ...VALIDO, nome: "a".repeat(41) })).toEqual(["Até 40 caracteres."])
  })

  it("a descrição é opcional e vai até 120 caracteres", () => {
    expect(erros({ ...VALIDO, descricao: "" })).toEqual([])
    expect(erros({ ...VALIDO, descricao: "a".repeat(121) })).toEqual(["Até 120 caracteres."])
  })

  it("pede ao menos uma tela liberada", () => {
    expect(erros({ ...VALIDO, permissoes: {} })).toEqual(["Libere ao menos uma tela."])
  })

  it("só aceita as quatro ações", () => {
    expect(erros({ ...VALIDO, permissoes: { pdv: ["apagar"] } })).not.toEqual([])
  })
})
