import { describe, expect, test } from "vitest"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { esquemaLoja } from "../regras/esquema-loja"
import { SEGMENTOS_PAINEL } from "../segmentos-painel"
import { carregarCatalogo, carregarCatalogoDaFilial } from "./catalogos"
import { gerarPedidos } from "./gerar-pedidos"

const LOJAS = {
  adega: "Adega da Vila",
  acougue: "Açougue Sabor da Carne",
  pizzaria: "Casa da Pizza",
  salao: "Empório das Deusas",
  lanchonete: "Quiosque do Mineiro",
  farmacia: "Drogaria Bem Estar",
}

describe.each(SEGMENTOS_PAINEL.map((segmento) => segmento.id))("catálogo de %s", (segmento) => {
  test("a configuração da loja passa no esquema das configurações", async () => {
    const { loja } = await carregarCatalogo(segmento)
    const resultado = esquemaLoja.safeParse(loja)
    expect(resultado.success ? [] : resultado.error.issues.map((erro) => erro.message)).toEqual([])
  })

  test("é a loja de referência e gera uma semana de pedidos com valor", async () => {
    const catalogo = await carregarCatalogo(segmento)
    expect(catalogo.loja.nome).toBe(LOJAS[segmento])

    const pedidos = gerarPedidos({
      catalogo,
      segmento,
      de: new Date(2026, 10, 7),
      agora: new Date(2026, 10, 13, 18, 0),
    })
    expect(pedidos.length).toBeGreaterThan(20)
    for (const pedido of pedidos) {
      expect(pedido.itens.length).toBeGreaterThan(0)
      expect(pedido.total).toBeGreaterThanOrEqual(0)
    }
    expect(pedidos.some((pedido) => pedido.total > 0)).toBe(true)
  })

  test("todo produto aponta para uma categoria que existe", async () => {
    const catalogo = await carregarCatalogo(segmento)
    const categorias = new Set(catalogo.categorias.map((categoria) => categoria.id))
    for (const produto of catalogo.produtos) expect(categorias).toContain(produto.categoriaId)
  })
})

describe("combos da adega", () => {
  test("os gelos dos combos vêm ligados aos produtos de gelo do cardápio", async () => {
    const { produtos } = await carregarCatalogo("adega")
    const combo = produtos.find((produto) => produto.id === "prod-master-black-combo-2-gelo")
    const gelos = combo?.grupos.find((grupo) => grupo.nome === "Sabores do Gelo")
    const ligacao = Object.fromEntries(
      (gelos?.itens ?? []).map((opcao) => [opcao.nome, opcao.produtoId ?? null]),
    )
    expect(ligacao).toMatchObject({
      "Gelo de Coco": "prod-gelo-de-coco",
      "Gelo de Maçã Verde": "prod-gelo-de-maca-verde",
      "Gelo de Morango c/ Pêssego": "prod-gelo-de-morango-com-pessego",
      "Gelo Blue Ice": "prod-gelo-de-blue-ice-azul",
      // Sem produto no cardápio: continua uma opção solta.
      "Gelo Tradicional": null,
    })
  })
})

describe("catálogo de cada filial", () => {
  const filial = (id: string) => {
    const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
    if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
    return encontrada
  }

  test("a filial negócio próprio usa o catálogo do modelo dela", async () => {
    const catalogo = await carregarCatalogoDaFilial(filial("pizzaria-burger-house"))

    expect(catalogo.loja.nome).toBe("Burger House")
    expect(catalogo.loja.endereco).toBe("Av. Cassiano Ricardo, 620 - Jardim Aquarius")
    expect(catalogo.produtos.some((produto) => produto.id === "prod-bh-x-burger")).toBe(true)
  })

  test("a variação usa o catálogo da loja, com o endereço da filial e produtos desligados", async () => {
    const catalogo = await carregarCatalogoDaFilial(filial("pizzaria-zona-sul"))

    expect(catalogo.loja.nome).toBe("Casa da Pizza")
    expect(catalogo.loja.endereco).toBe("Rua dos Sabiás, 455, Jardim Satélite")
    expect(catalogo.produtos.find((produto) => produto.id === "prod-quatro-queijos")?.ativo).toBe(
      false,
    )
    expect(catalogo.produtos.find((produto) => produto.id === "prod-calabresa")?.ativo).toBe(true)
  })

  test("negócio próprio sem modelo cai no catálogo do segmento da filial", async () => {
    const catalogo = await carregarCatalogoDaFilial({
      ...filial("pizzaria-burger-house"),
      modelo: undefined,
    })

    expect(catalogo.loja.nome).toBe("Burger House")
    expect(catalogo.produtos.some((produto) => produto.id === "prod-pastel-mineiro")).toBe(true)
    expect(catalogo.produtos.some((produto) => produto.id === "prod-bh-x-burger")).toBe(false)
  })
})
