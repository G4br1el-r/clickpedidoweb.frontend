import { describe, expect, it } from "vitest"
import { catalogoDeTeste } from "@/lib/admin/dados/catalogo-de-teste"
import { catalogoDaFilial } from "./catalogo"
import { filialDeTeste } from "./filial-de-teste"

describe("catalogoDaFilial", () => {
  it("troca endereço e telefone pelos da filial e mantém o nome da loja", () => {
    const base = catalogoDeTeste()
    const filial = filialDeTeste("praca", {
      endereco: "Praça da Matriz, 35",
      telefone: "(12) 99707-3066",
    })

    const { loja } = catalogoDaFilial(base, filial)

    expect(loja.endereco).toBe("Praça da Matriz, 35")
    expect(loja.telefone).toBe("(12) 99707-3066")
    expect(loja.whatsapp).toBe("12997073066")
    expect(loja.nome).toBe(base.loja.nome)
  })

  it("negócio próprio leva o nome da filial como nome da loja", () => {
    const base = catalogoDeTeste()
    const filial = filialDeTeste("burger", { modo: "proprio", nome: "Burger House" })

    expect(catalogoDaFilial(base, filial).loja.nome).toBe("Burger House")
  })

  it("desliga do cardápio os produtos ocultos da filial", () => {
    const base = catalogoDeTeste()
    const [primeiro] = base.produtos
    const filial = filialDeTeste("zona-sul", { produtosOcultos: [primeiro.id] })

    const { produtos } = catalogoDaFilial(base, filial)

    expect(produtos.find((produto) => produto.id === primeiro.id)?.ativo).toBe(false)
    expect(
      produtos.filter((produto) => produto.id !== primeiro.id).every((produto) => produto.ativo),
    ).toBe(true)
  })

  it("sem produtos ocultos, devolve o cardápio como está", () => {
    const base = catalogoDeTeste()

    expect(catalogoDaFilial(base, filialDeTeste("centro")).produtos).toEqual(base.produtos)
  })

  it("não altera o catálogo original", () => {
    const base = catalogoDeTeste()
    const copia = structuredClone(base)

    catalogoDaFilial(base, filialDeTeste("zona-sul", { produtosOcultos: [base.produtos[0].id] }))

    expect(base).toEqual(copia)
  })
})
