import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, test } from "vitest"
import { gerarPedidos } from "@/lib/admin/dados/gerar-pedidos"
import { esquemaLoja } from "@/lib/admin/regras/esquema-loja"
import { catalogoHamburgueria } from "./hamburgueria"

describe("catálogo da Burger House", () => {
  test("a configuração da loja passa no esquema das configurações", () => {
    const resultado = esquemaLoja.safeParse(catalogoHamburgueria.loja)

    expect(resultado.success ? [] : resultado.error.issues.map((erro) => erro.message)).toEqual([])
  })

  test("é a Burger House e gera uma semana de pedidos com valor no segmento lanchonete", () => {
    const pedidos = gerarPedidos({
      catalogo: catalogoHamburgueria,
      segmento: "lanchonete",
      de: new Date(2026, 10, 7),
      agora: new Date(2026, 10, 13, 22, 0),
    })

    expect(catalogoHamburgueria.loja.nome).toBe("Burger House")
    expect(pedidos.length).toBeGreaterThan(20)
    expect(pedidos.some((pedido) => pedido.total > 0)).toBe(true)
  })

  test("todo produto aponta para uma categoria que existe", () => {
    const categorias = new Set(catalogoHamburgueria.categorias.map((categoria) => categoria.id))

    for (const produto of catalogoHamburgueria.produtos)
      expect(categorias).toContain(produto.categoriaId)
  })

  test("todo produto tem foto que existe em public", () => {
    for (const produto of catalogoHamburgueria.produtos) {
      expect(existsSync(join(process.cwd(), "public", produto.imagem ?? ""))).toBe(true)
    }
  })

  test("os ids dos produtos não se repetem", () => {
    const ids = catalogoHamburgueria.produtos.map((produto) => produto.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  test("tem hambúrgueres, porções, combos, bebidas e sobremesas", () => {
    expect(catalogoHamburgueria.categorias.map((categoria) => categoria.nome)).toEqual([
      "Hambúrgueres",
      "Porções",
      "Combos",
      "Bebidas",
      "Sobremesas",
    ])
  })
})
