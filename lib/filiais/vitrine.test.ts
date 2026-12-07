import { describe, expect, test } from "vitest"
import { cardapioCasaDaPizza, casaDaPizza } from "@/lib/mock/casa-da-pizza"
import { VITRINES_DE_FILIAL } from "@/lib/mock/vitrines"
import type { Categoria } from "@/lib/tipos"
import { filialDeTeste } from "./filial-de-teste"
import { categoriasDaFilial, filialEscolhida, lojaDaFilial, vitrineDaFilial } from "./vitrine"

const zonaSul = filialDeTeste("pizzaria-zona-sul", {
  nome: "Zona Sul",
  endereco: "Rua dos Sabiás, 455, Jardim Satélite",
  telefone: "(12) 99777-1203",
  produtosOcultos: ["prod-quatro-queijos", "prod-frango"],
})

describe("lojaDaFilial", () => {
  test("põe o endereço e o telefone da filial na loja base", () => {
    const loja = lojaDaFilial(casaDaPizza, zonaSul)
    expect(loja.endereco).toBe("Rua dos Sabiás, 455, Jardim Satélite")
    expect(loja.telefone).toBe("(12) 99777-1203")
  })

  test("a variação mantém nome, logo e tema da loja base", () => {
    const loja = lojaDaFilial(casaDaPizza, zonaSul)
    expect(loja.nome).toBe("Casa da Pizza")
    expect(loja.logo).toBe(casaDaPizza.logo)
    expect(loja.tema).toBe(casaDaPizza.tema)
    expect(loja.id).toBe(casaDaPizza.id)
  })

  test("telefone só com dígitos sai formatado", () => {
    const loja = lojaDaFilial(casaDaPizza, filialDeTeste("x", { telefone: "12997771203" }))
    expect(loja.telefone).toBe("(12) 99777-1203")
  })
})

describe("categoriasDaFilial", () => {
  const nomesDosProdutos = (categorias: Categoria[]) =>
    categorias.flatMap((categoria) => categoria.produtos.map((produto) => produto.id))

  test("sem produtos ocultos devolve o cardápio inteiro", () => {
    const categorias = categoriasDaFilial(cardapioCasaDaPizza, filialDeTeste("centro"))
    expect(categorias).toEqual(cardapioCasaDaPizza)
  })

  test("tira os produtos ocultos comparando sem o prefixo prod-", () => {
    const categorias = categoriasDaFilial(cardapioCasaDaPizza, zonaSul)
    const ids = nomesDosProdutos(categorias)
    expect(ids).not.toContain("quatro-queijos")
    expect(ids).not.toContain("frango")
    expect(ids).toContain("calabresa")
    expect(ids).toHaveLength(nomesDosProdutos(cardapioCasaDaPizza).length - 2)
  })

  test("aceita o id oculto já sem o prefixo", () => {
    const categorias = categoriasDaFilial(
      cardapioCasaDaPizza,
      filialDeTeste("y", { produtosOcultos: ["calabresa"] }),
    )
    expect(nomesDosProdutos(categorias)).not.toContain("calabresa")
  })

  test("descarta a categoria que ficou vazia", () => {
    const [primeira, ...demais] = cardapioCasaDaPizza
    const tudoDaPrimeira = primeira.produtos.map((produto) => produto.id)
    const categorias = categoriasDaFilial(
      cardapioCasaDaPizza,
      filialDeTeste("z", { produtosOcultos: tudoDaPrimeira }),
    )
    expect(categorias.map((categoria) => categoria.id)).toEqual(demais.map((c) => c.id))
  })
})

describe("vitrineDaFilial", () => {
  const base = { loja: casaDaPizza, categorias: cardapioCasaDaPizza }
  const burgerHouse = filialDeTeste("pizzaria-burger-house", {
    nome: "Burger House",
    modo: "proprio",
    segmento: "lanchonete",
    modelo: "hamburgueria",
  })

  test("a Burger House tem vitrine própria, com tema e cardápio de hambúrguer", () => {
    const { loja, categorias } = VITRINES_DE_FILIAL.hamburgueria
    expect(loja.id).toBe("burger-house")
    expect(loja.nome).toBe("Burger House")
    expect(loja.segmento).toBe("lanchonete")
    expect(loja.tema.primaria).toBe("#9A2B14")
    expect(categorias.map((categoria) => categoria.nome)).toEqual([
      "Hambúrgueres",
      "Porções",
      "Combos",
      "Bebidas",
      "Sobremesas",
    ])
  })

  test("filial própria com modelo conhecido usa a vitrine do modelo", () => {
    expect(vitrineDaFilial(burgerHouse, base)).toBe(VITRINES_DE_FILIAL.hamburgueria)
  })

  test("filial própria sem modelo, ou com modelo desconhecido, cai na loja base mesclada", () => {
    const semModelo = filialDeTeste("a", { modo: "proprio", endereco: "Rua A, 1" })
    expect(vitrineDaFilial(semModelo, base).loja.endereco).toBe("Rua A, 1")
    const desconhecido = filialDeTeste("b", { modo: "proprio", modelo: "sushi" })
    expect(vitrineDaFilial(desconhecido, base).loja.nome).toBe("Casa da Pizza")
  })

  test("um modelo que só existe no protótipo do objeto não conta como conhecido", () => {
    const esquisito = filialDeTeste("d", { modo: "proprio", modelo: "constructor" })
    expect(vitrineDaFilial(esquisito, base).loja.nome).toBe("Casa da Pizza")
  })

  test("variação mescla endereço e telefone e tira os produtos ocultos", () => {
    const { loja, categorias } = vitrineDaFilial(zonaSul, base)
    expect(loja.endereco).toBe("Rua dos Sabiás, 455, Jardim Satélite")
    expect(categorias.flatMap((categoria) => categoria.produtos.map((p) => p.id))).not.toContain(
      "frango",
    )
  })

  test("variação com modelo definido continua sendo a loja base", () => {
    const variacao = filialDeTeste("c", { modelo: "hamburgueria" })
    expect(vitrineDaFilial(variacao, base).loja.id).toBe(casaDaPizza.id)
  })
})

describe("filialEscolhida", () => {
  const centro = filialDeTeste("centro", { ordem: 1 })
  const sul = filialDeTeste("sul", { ordem: 2 })
  const inativa = filialDeTeste("inativa", { ordem: 3, ativa: false })
  const adega = filialDeTeste("adega-unica", { lojaId: "adega", segmento: "adega" })
  const todas = [centro, sul, inativa, adega]

  test("com 2 filiais ativas e sem escolha, não há filial", () => {
    expect(filialEscolhida(todas, "pizzaria", undefined)).toBeNull()
  })

  test("com 2 filiais ativas, devolve a escolhida", () => {
    expect(filialEscolhida(todas, "pizzaria", "sul")?.id).toBe("sul")
  })

  test("escolha de filial inativa, inexistente ou de outra loja não vale", () => {
    expect(filialEscolhida(todas, "pizzaria", "inativa")).toBeNull()
    expect(filialEscolhida(todas, "pizzaria", "nao-existe")).toBeNull()
    expect(filialEscolhida(todas, "pizzaria", "adega-unica")).toBeNull()
  })

  test("com uma filial ativa só, a loja base já é a filial: não há o que escolher", () => {
    expect(filialEscolhida(todas, "adega", undefined)).toBeNull()
    expect(filialEscolhida([centro, inativa], "pizzaria", "inativa")).toBeNull()
  })

  test("loja sem filial nenhuma não tem filial", () => {
    expect(filialEscolhida(todas, "acougue", undefined)).toBeNull()
  })
})
