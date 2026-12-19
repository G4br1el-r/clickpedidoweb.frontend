import { describe, expect, test } from "vitest"
import type { Categoria, Produto } from "../dados/tipos"
import {
  camposDosFiltrosDoEstoque,
  filtrarEstoque,
  situacaoDoProduto,
  VISOES_PRONTAS_DO_ESTOQUE,
} from "./filtro-estoque"

function produto(nome: string, mudancas: Partial<Produto> = {}): Produto {
  return {
    id: nome,
    categoriaId: "cat-bebidas",
    nome,
    descricao: "",
    preco: 10,
    ativo: true,
    disponivel: true,
    destaque: false,
    oferta: false,
    ordem: 1,
    unidade: "un",
    grupos: [],
    ...mudancas,
  }
}

const controle = (quantidade: number, minimo = 5) => ({
  estoque: { controlar: true, quantidade, minimo, esgotarAoZerar: true },
})

const PRODUTOS = [
  produto("Suco", controle(20)),
  produto("Água", controle(0)),
  produto("Refrigerante", controle(3)),
  produto("Cerveja", controle(-2)),
  produto("Pastel", { categoriaId: "cat-salgados" }),
  produto("Coxinha", { ...controle(1), categoriaId: "cat-salgados" }),
]

const CATEGORIAS: Categoria[] = [
  { id: "cat-bebidas", nome: "Bebidas", ordem: 1, ativa: true },
  { id: "cat-salgados", nome: "Salgados", ordem: 2, ativa: true },
]

const nomes = (linhas: { produto: Produto }[]) => linhas.map((linha) => linha.produto.nome)

describe("situacaoDoProduto", () => {
  test("sem controle de estoque é sem-controle, senão a situação do saldo", () => {
    expect(situacaoDoProduto(PRODUTOS[0])).toBe("ok")
    expect(situacaoDoProduto(PRODUTOS[3])).toBe("negativo")
    expect(situacaoDoProduto(PRODUTOS[4])).toBe("sem-controle")
    expect(
      situacaoDoProduto(produto("Off", { estoque: { ...controle(9).estoque, controlar: false } })),
    ).toBe("sem-controle")
  })
})

describe("filtrarEstoque", () => {
  test("sem filtro traz só os controlados, o que pede atenção primeiro e depois pelo nome", () => {
    expect(nomes(filtrarEstoque(PRODUTOS, CATEGORIAS, {}))).toEqual([
      "Cerveja",
      "Água",
      "Coxinha",
      "Refrigerante",
      "Suco",
    ])
  })

  test("sem controle só aparece quando alguém escolhe", () => {
    expect(nomes(filtrarEstoque(PRODUTOS, CATEGORIAS, { situacoes: ["sem-controle"] }))).toEqual([
      "Pastel",
    ])
    expect(
      nomes(filtrarEstoque(PRODUTOS, CATEGORIAS, { situacoes: ["ok", "sem-controle"] })),
    ).toEqual(["Suco", "Pastel"])
  })

  test("cada linha leva o nome da categoria e a situação", () => {
    const [cerveja] = filtrarEstoque(PRODUTOS, CATEGORIAS, { busca: "cerveja" })
    expect(cerveja).toMatchObject({ categoria: "Bebidas", situacao: "negativo" })
  })

  test("várias situações somam, e a categoria corta junto", () => {
    expect(
      nomes(
        filtrarEstoque(PRODUTOS, CATEGORIAS, {
          situacoes: ["zerado", "negativo", "baixo"],
          categorias: ["cat-bebidas"],
        }),
      ),
    ).toEqual(["Cerveja", "Água", "Refrigerante"])
  })

  test("busca no nome sem acento", () => {
    expect(nomes(filtrarEstoque(PRODUTOS, CATEGORIAS, { busca: "agua" }))).toEqual(["Água"])
  })
})

describe("camposDosFiltrosDoEstoque", () => {
  test("situação e categoria, cada contagem com o outro filtro aplicado", () => {
    const [situacao, categoria] = camposDosFiltrosDoEstoque(PRODUTOS, CATEGORIAS, {
      categorias: ["cat-salgados"],
      situacoes: ["sem-controle"],
    })

    expect(situacao).toEqual({
      id: "situacao",
      titulo: "Situação",
      opcoes: [
        { valor: "negativo", rotulo: "Negativo", quantidade: 0 },
        { valor: "zerado", rotulo: "Zerado", quantidade: 0 },
        { valor: "baixo", rotulo: "Baixo", quantidade: 1 },
        { valor: "ok", rotulo: "OK", quantidade: 0 },
        { valor: "sem-controle", rotulo: "Sem controle", quantidade: 1 },
      ],
    })
    expect(categoria).toEqual({
      id: "categoria",
      titulo: "Categoria",
      opcoes: [
        { valor: "cat-bebidas", rotulo: "Bebidas", quantidade: 0 },
        { valor: "cat-salgados", rotulo: "Salgados", quantidade: 1 },
      ],
    })
  })

  test("sem situação escolhida, a categoria conta só os controlados e sem controle mostra quantos há", () => {
    const [situacao, categoria] = camposDosFiltrosDoEstoque(PRODUTOS, CATEGORIAS, {})
    expect(situacao.opcoes.at(-1)).toEqual({
      valor: "sem-controle",
      rotulo: "Sem controle",
      quantidade: 1,
    })
    expect(categoria.opcoes.map((opcao) => opcao.quantidade)).toEqual([4, 1])
  })

  test("a categoria repetida entre filiais aparece uma vez só", () => {
    const [, categoria] = camposDosFiltrosDoEstoque(PRODUTOS, [...CATEGORIAS, CATEGORIAS[0]], {})
    expect(categoria.opcoes.map((opcao) => opcao.valor)).toEqual(["cat-bebidas", "cat-salgados"])
  })
})

describe("VISOES_PRONTAS_DO_ESTOQUE", () => {
  test("zerados e negativos andam juntos, como no resumo do topo", () => {
    expect(VISOES_PRONTAS_DO_ESTOQUE).toEqual([
      {
        id: "pedem-atencao",
        nome: "Pedem atenção",
        valores: { situacao: ["negativo", "zerado", "baixo"] },
      },
      { id: "zerados", nome: "Zerados e negativos", valores: { situacao: ["negativo", "zerado"] } },
      { id: "sem-controle", nome: "Sem controle", valores: { situacao: ["sem-controle"] } },
    ])
  })
})
