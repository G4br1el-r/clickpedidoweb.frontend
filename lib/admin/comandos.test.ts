import { describe, expect, test } from "vitest"
import { modulosDaPaleta, pontuarComando } from "./comandos"

const tudo = () => true

describe("modulosDaPaleta", () => {
  test("traz os módulos do segmento na ordem do menu, com a letra do atalho", () => {
    const modulos = modulosDaPaleta(["pizzaria"], tudo)

    expect(modulos[0]).toEqual({
      id: "visao-geral",
      titulo: "Visão geral",
      href: "/admin",
      grupo: "Operação",
      atalho: "v",
    })
    expect(modulos.map((modulo) => modulo.id)).toContain("fila")
    expect(modulos.map((modulo) => modulo.id)).not.toContain("receitas")
  })

  test("respeita as permissões do usuário em vigor", () => {
    const modulos = modulosDaPaleta(["pizzaria"], (id) => id === "pdv" || id === "pedidos")

    expect(modulos.map((modulo) => modulo.id)).toEqual(["pdv", "pedidos"])
  })

  test("usa o nome que o segmento dá ao módulo", () => {
    const modulos = modulosDaPaleta(["farmacia"], tudo)

    expect(modulos.find((modulo) => modulo.id === "cardapio")?.titulo).toBe("Produtos")
    expect(modulos.map((modulo) => modulo.id)).toContain("receitas")
  })
})

describe("pontuarComando", () => {
  test("busca vazia aceita tudo", () => {
    expect(pontuarComando("Fila de pedidos", "", [])).toBe(1)
  })

  test("ignora acentos e maiúsculas", () => {
    expect(pontuarComando("Farmácia (Segmento)", "farmacia", [])).toBeGreaterThan(0)
    expect(pontuarComando("Farmacia (Segmento)", "FARMÁCIA", [])).toBeGreaterThan(0)
  })

  test("quem começa com a busca vale mais do que quem só contém", () => {
    const comeca = pontuarComando("Estoque", "est", [])
    const contem = pontuarComando("Lotes e estoque", "est", [])
    expect(comeca).toBeGreaterThan(contem)
  })

  test("palavras-chave contam, mas valem menos que o nome", () => {
    const nome = pontuarComando("Pizzaria", "casa", [])
    const chave = pontuarComando("Pizzaria", "casa", ["Casa da Pizza"])
    expect(nome).toBe(0)
    expect(chave).toBeGreaterThan(0)
    expect(chave).toBeLessThan(pontuarComando("Casa da Pizza", "casa", []))
  })

  test("letras espalhadas não são um acerto", () => {
    expect(pontuarComando("Tipografia (personalizar)", "pizzaria", [])).toBe(0)
  })
})
