import type { StaticImageData } from "next/image"
import { describe, expect, test } from "vitest"
import { categoriasSugeridas, completaOMinimo, sugerirAdicionais } from "./sugestoes-sacola"
import type { Categoria, GrupoOpcao, Produto } from "./tipos"

const IMAGEM = { src: "/foto.jpg", width: 1, height: 1 } as StaticImageData

function produto(id: string, preco: number, extra: Partial<Produto> = {}): Produto {
  return {
    id,
    tipo: "produto",
    nome: id,
    descricao: "",
    preco,
    imagem: IMAGEM,
    ...extra,
  } as Produto
}

function categoria(produtos: Produto[]): Categoria {
  return { id: "c", nome: "C", produtos }
}

const GRUPO_OBRIGATORIO = {
  id: "g",
  tipo: "opcao",
  nome: "G",
  titulo: "G",
  obrigatorio: true,
  itens: [{ id: "i", nome: "I", extra: 0 }],
} as GrupoOpcao

describe("sugerirAdicionais", () => {
  test("devolve os dois mais baratos do cardápio", () => {
    const cardapio = [categoria([produto("a", 30), produto("b", 5), produto("c", 12)])]
    expect(sugerirAdicionais(cardapio, []).map(({ id }) => id)).toEqual(["b", "c"])
  })

  test("não sugere o que já está na sacola", () => {
    const cardapio = [categoria([produto("a", 30), produto("b", 5), produto("c", 12)])]
    const itens = [{ produtoId: "b" }] as never
    expect(sugerirAdicionais(cardapio, itens).map(({ id }) => id)).toEqual(["c", "a"])
  })

  test("não sugere o que precisa de escolha, pesagem ou balcão", () => {
    const cardapio = [
      categoria([
        produto("com-opcao", 3, { grupos: [GRUPO_OBRIGATORIO] }),
        produto("no-kg", 4, { unidade: "kg" }),
        produto("simples", 20),
      ]),
    ]
    expect(sugerirAdicionais(cardapio, []).map(({ id }) => id)).toEqual(["simples"])
  })

  test("respeita a quantidade pedida", () => {
    const cardapio = [categoria([produto("a", 1), produto("b", 2), produto("c", 3)])]
    expect(sugerirAdicionais(cardapio, [], 1).map(({ id }) => id)).toEqual(["a"])
  })
})

describe("sugerirAdicionais com o mínimo em falta", () => {
  test("prefere os mais baratos que fecham o que falta", () => {
    const cardapio = [
      categoria([produto("a", 6), produto("b", 10), produto("c", 14), produto("d", 30)]),
    ]
    expect(sugerirAdicionais(cardapio, [], 2, 12).map(({ id }) => id)).toEqual(["c", "d"])
  })

  test("sem nenhum que feche sozinho, aproxima com os mais caros e completa o par", () => {
    const cardapio = [categoria([produto("a", 3), produto("b", 6), produto("c", 10)])]
    expect(sugerirAdicionais(cardapio, [], 2, 40).map(({ id }) => id)).toEqual(["c", "b"])
  })

  test("com apenas um que fecha, completa com o mais perto de fechar", () => {
    const cardapio = [categoria([produto("a", 3), produto("b", 6), produto("c", 14)])]
    expect(sugerirAdicionais(cardapio, [], 2, 12).map(({ id }) => id)).toEqual(["c", "b"])
  })

  test("com o mínimo atingido, volta aos mais baratos", () => {
    const cardapio = [categoria([produto("a", 30), produto("b", 5), produto("c", 12)])]
    expect(sugerirAdicionais(cardapio, [], 2, 0).map(({ id }) => id)).toEqual(["b", "c"])
  })
})

describe("completaOMinimo", () => {
  test("é verdade quando o preço cobre o que falta", () => {
    expect(completaOMinimo(17, 17)).toBe(true)
    expect(completaOMinimo(10, 17)).toBe(false)
  })

  test("não há o que completar quando nada falta", () => {
    expect(completaOMinimo(10, 0)).toBe(false)
  })
})

describe("categoriasSugeridas", () => {
  test("devolve as três categorias com mais opções", () => {
    const cardapio = [
      { id: "a", nome: "A", produtos: [produto("1", 1)] },
      { id: "b", nome: "B", produtos: [produto("2", 1), produto("3", 1), produto("4", 1)] },
      { id: "c", nome: "C", produtos: [produto("5", 1), produto("6", 1)] },
      { id: "d", nome: "D", produtos: [produto("7", 1), produto("8", 1)] },
    ]
    expect(categoriasSugeridas(cardapio).map(({ id }) => id)).toEqual(["b", "c", "d"])
  })

  test("com menos de três categorias, devolve as que existem", () => {
    expect(categoriasSugeridas([{ id: "a", nome: "A", produtos: [produto("1", 1)] }])).toHaveLength(
      1,
    )
  })
})
