import { describe, expect, test } from "vitest"
import type { Categoria, GrupoOpcao, Produto } from "../dados/tipos"
import {
  camposDosFiltrosDoCardapio,
  copiarProduto,
  filtrarProdutos,
  ORDENS_DO_CARDAPIO,
  opcaoDoProduto,
  ordenarProdutos,
  percentualOferta,
  reordenar,
  replicarOpcoes,
  type SituacaoProduto,
  sincronizarOpcoes,
  soltarOpcoesDe,
  VISOES_PRONTAS_DO_CARDAPIO,
} from "./cardapio"

const borda: GrupoOpcao = {
  id: "grp-1",
  nome: "Borda",
  minimo: 1,
  maximo: 1,
  gratisAte: 0,
  ordem: 1,
  ativo: true,
  itens: [{ id: "opc-1", nome: "Catupiry", precoAdicional: 8, ordem: 1, ativo: true }],
}

function produto(id: string, mudancas: Partial<Produto> = {}): Produto {
  return {
    id,
    categoriaId: "cat-pizzas",
    nome: id,
    descricao: "",
    preco: 50,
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

const PRODUTOS = [
  produto("Calabresa", {
    descricao: "Calabresa artesanal e cebola",
    imagem: "/mock/calabresa.webp",
    destaque: true,
    grupos: [borda],
  }),
  produto("Muçarela", { disponivel: false }),
  produto("Portuguesa", { ativo: false }),
  produto("Frango", { oferta: true, preco: 40, precoOriginal: 50 }),
  produto("Coca-Cola", { categoriaId: "cat-bebidas", preco: 8 }),
]
const nomes = (lista: Produto[]) => lista.map((item) => item.nome)

/** Ids previsíveis para os testes: id-1, id-2… */
function ids() {
  let contador = 0
  return () => {
    contador += 1
    return `id-${contador}`
  }
}

describe("filtrarProdutos", () => {
  test("busca no nome e na descrição, sem acento", () => {
    expect(nomes(filtrarProdutos(PRODUTOS, { busca: "mucarela" }))).toEqual(["Muçarela"])
    expect(nomes(filtrarProdutos(PRODUTOS, { busca: "cebola" }))).toEqual(["Calabresa"])
  })

  test("filtra por uma ou mais categorias", () => {
    expect(nomes(filtrarProdutos(PRODUTOS, { categorias: ["cat-bebidas"] }))).toEqual(["Coca-Cola"])
    expect(filtrarProdutos(PRODUTOS, { categorias: ["cat-bebidas", "cat-pizzas"] })).toHaveLength(5)
  })

  test("cada situação acha os seus produtos", () => {
    const de = (situacao: SituacaoProduto) =>
      nomes(filtrarProdutos(PRODUTOS, { situacoes: [situacao] }))
    expect(de("esgotados")).toEqual(["Muçarela"])
    expect(de("ocultos")).toEqual(["Portuguesa"])
    expect(de("ofertas")).toEqual(["Frango"])
    expect(de("destaques")).toEqual(["Calabresa"])
    expect(de("disponiveis")).toEqual(["Calabresa", "Frango", "Coca-Cola"])
    expect(de("sem-foto")).toEqual(["Muçarela", "Portuguesa", "Frango", "Coca-Cola"])
    expect(de("sem-descricao")).toEqual(["Muçarela", "Portuguesa", "Frango", "Coca-Cola"])
  })

  test("várias situações somam os produtos de cada uma", () => {
    expect(nomes(filtrarProdutos(PRODUTOS, { situacoes: ["esgotados", "ocultos"] }))).toEqual([
      "Muçarela",
      "Portuguesa",
    ])
  })
})

describe("camposDosFiltrosDoCardapio", () => {
  const CATEGORIAS: Categoria[] = [
    { id: "cat-pizzas", nome: "Pizzas", ordem: 1, ativa: true },
    { id: "cat-bebidas", nome: "Bebidas", ordem: 2, ativa: true },
    { id: "cat-doces", nome: "Doces", ordem: 3, ativa: true },
  ]

  test("situação e categoria, com a contagem que respeita o outro filtro", () => {
    const [situacao, categoria] = camposDosFiltrosDoCardapio(PRODUTOS, CATEGORIAS, {
      categorias: ["cat-pizzas"],
    })

    expect(situacao).toEqual({
      id: "situacao",
      titulo: "Situação",
      opcoes: [
        { valor: "disponiveis", rotulo: "Disponíveis", quantidade: 2 },
        { valor: "esgotados", rotulo: "Esgotados", quantidade: 1 },
        { valor: "ocultos", rotulo: "Ocultos", quantidade: 1 },
        { valor: "destaques", rotulo: "Destaques", quantidade: 1 },
        { valor: "ofertas", rotulo: "Em oferta", quantidade: 1 },
        { valor: "sem-foto", rotulo: "Sem foto", quantidade: 3 },
        { valor: "sem-descricao", rotulo: "Sem descrição", quantidade: 3 },
      ],
    })
    expect(categoria).toEqual({
      id: "categoria",
      titulo: "Categoria",
      opcoes: [
        { valor: "cat-pizzas", rotulo: "Pizzas", quantidade: 4 },
        { valor: "cat-bebidas", rotulo: "Bebidas", quantidade: 1 },
        { valor: "cat-doces", rotulo: "Doces", quantidade: 0 },
      ],
    })
  })

  test("a categoria repetida entre filiais aparece uma vez só", () => {
    const [, categoria] = camposDosFiltrosDoCardapio(PRODUTOS, [...CATEGORIAS, CATEGORIAS[1]], {})

    expect(categoria.opcoes.map((opcao) => opcao.valor)).toEqual([
      "cat-pizzas",
      "cat-bebidas",
      "cat-doces",
    ])
  })

  test("as visões prontas usam só campos da folha", () => {
    expect(VISOES_PRONTAS_DO_CARDAPIO.map((visao) => visao.nome)).toEqual([
      "Esgotados",
      "Ocultos",
      "Em oferta",
      "Destaques",
      "Sem foto",
      "Sem descrição",
    ])
    for (const visao of VISOES_PRONTAS_DO_CARDAPIO) {
      expect(Object.keys(visao.valores)).toEqual(["situacao"])
    }
  })
})

describe("percentualOferta", () => {
  test("de R$ 50 por R$ 40 são 20% de desconto", () => {
    expect(percentualOferta(PRODUTOS[3])).toBe(20)
  })

  test("sem oferta ou com preço 'de' menor, não há desconto", () => {
    expect(percentualOferta(PRODUTOS[0])).toBeNull()
    expect(
      percentualOferta(produto("X", { oferta: true, preco: 60, precoOriginal: 50 })),
    ).toBeNull()
  })
})

describe("copiarProduto", () => {
  test("a cópia ganha nome com (Cópia) e ids novos, inclusive nas opções", () => {
    const copia = copiarProduto(PRODUTOS[0], ids())
    expect(copia.id).toBe("id-1")
    expect(copia.nome).toBe("Calabresa (Cópia)")
    expect(copia.grupos[0].id).toBe("id-2")
    expect(copia.grupos[0].itens[0].id).toBe("id-3")
    expect(copia.grupos[0].itens[0].nome).toBe("Catupiry")
  })

  test("o nome da cópia não passa de 80 caracteres", () => {
    expect(copiarProduto(produto("A".repeat(80)), ids()).nome).toHaveLength(80)
  })
})

describe("replicarOpcoes", () => {
  test("os outros produtos da mesma categoria ficam com as mesmas opções", () => {
    const resultado = replicarOpcoes(PRODUTOS, "Calabresa", ids())
    const muçarela = resultado.find((item) => item.id === "Muçarela")
    expect(muçarela?.grupos.map((grupo) => grupo.nome)).toEqual(["Borda"])
    expect(muçarela?.grupos[0].id).not.toBe("grp-1")
    // Outra categoria não muda.
    expect(resultado.find((item) => item.id === "Coca-Cola")?.grupos).toEqual([])
  })
})

describe("item que não existe", () => {
  test("replicar de um produto que não existe não muda nada", () => {
    expect(replicarOpcoes(PRODUTOS, "Não existe", ids())).toEqual(PRODUTOS)
  })

  test("reordenar com um id desconhecido mantém a ordem", () => {
    const itens = [
      { id: "a", ordem: 1 },
      { id: "b", ordem: 2 },
    ]
    expect(reordenar(itens, "z", "a")).toEqual(itens)
  })
})

describe("reordenar", () => {
  test("move o item e renumera a ordem a partir de 1", () => {
    const categorias: Categoria[] = ["a", "b", "c"].map((id, indice) => ({
      id,
      nome: id,
      ordem: indice + 1,
      ativa: true,
    }))
    expect(reordenar(categorias, "c", "a").map(({ id, ordem }) => [id, ordem])).toEqual([
      ["c", 1],
      ["a", 2],
      ["b", 3],
    ])
  })
})

describe("opções ligadas a produtos (combos)", () => {
  const gelos: GrupoOpcao = {
    id: "grp-gelo",
    nome: "Sabores do Gelo",
    minimo: 0,
    maximo: 2,
    gratisAte: 1,
    ordem: 1,
    ativo: true,
    itens: [
      {
        id: "o1",
        nome: "Gelo de Coco",
        precoAdicional: 3,
        ordem: 1,
        ativo: true,
        produtoId: "coco",
      },
      { id: "o2", nome: "Gelo Tradicional", precoAdicional: 0, ordem: 2, ativo: true },
    ],
  }
  const combo = produto("combo", { grupos: [gelos] })
  const coco = produto("coco", { nome: "Gelo de Coco", preco: 6, precoBalcao: 5 })

  test("esgotar o produto desliga a opção em todos os combos; voltar religa", () => {
    const esgotado = sincronizarOpcoes([combo, coco], { ...coco, disponivel: false }, coco)
    expect(esgotado[0].grupos[0].itens.map((item) => item.ativo)).toEqual([false, true])
    const voltou = sincronizarOpcoes(esgotado, coco, { ...coco, disponivel: false })
    expect(voltou[0].grupos[0].itens.map((item) => item.ativo)).toEqual([true, true])
  })

  // Escolha: o `ativo` da opção só acompanha o produto quando a disponibilidade dele muda
  // (comparando com o produto anterior). Salvar sem mudar a disponibilidade respeita o que
  // a loja desligou à mão no combo.
  test("opção desligada à mão no combo continua desligada ao salvar o produto", () => {
    const desligada = produto("combo", {
      grupos: [{ ...gelos, itens: gelos.itens.map((item) => ({ ...item, ativo: false })) }],
    })
    const salvo = sincronizarOpcoes([desligada, coco], { ...coco, preco: 7 }, coco)
    expect(salvo[0].grupos[0].itens.map((item) => item.ativo)).toEqual([false, false])
  })

  test("excluir o produto desliga a opção e tira a ligação; as outras não mudam", () => {
    const [semCoco] = soltarOpcoesDe([combo, coco], "coco")
    expect(semCoco.grupos[0].itens).toEqual([
      { id: "o1", nome: "Gelo de Coco", precoAdicional: 3, ordem: 1, ativo: false },
      { id: "o2", nome: "Gelo Tradicional", precoAdicional: 0, ordem: 2, ativo: true },
    ])
  })

  test("renomear o produto renomeia a opção ligada; as outras não mudam", () => {
    const renomeado = sincronizarOpcoes([combo, coco], { ...coco, nome: "Gelo Coco Zero" })
    expect(renomeado[0].grupos[0].itens.map((item) => item.nome)).toEqual([
      "Gelo Coco Zero",
      "Gelo Tradicional",
    ])
  })

  test("produto vira opção ligada, com o nome e o preço de balcão", () => {
    expect(opcaoDoProduto(coco, 3, () => "opc-novo")).toEqual({
      id: "opc-novo",
      nome: "Gelo de Coco",
      precoAdicional: 5,
      ordem: 3,
      ativo: true,
      produtoId: "coco",
    })
  })
})

describe("ordenarProdutos", () => {
  const lista = [
    produto("Calabresa", { ordem: 2, preco: 46, custo: 30 }),
    produto("Atum", { ordem: 3, preco: 49 }),
    produto("Brócolis", { ordem: 1, preco: 43, custo: 15 }),
  ]
  const nomes = (produtos: Produto[]) => produtos.map((item) => item.nome)

  test("as ordens oferecidas, com a do cardápio primeiro", () => {
    expect(ORDENS_DO_CARDAPIO).toEqual([
      "cardapio",
      "nome",
      "menor-preco",
      "maior-preco",
      "menor-margem",
    ])
  })

  test("a ordem do cardápio segue a ordem cadastrada", () => {
    expect(nomes(ordenarProdutos(lista, "cardapio"))).toEqual(["Brócolis", "Calabresa", "Atum"])
  })

  test("nome em ordem alfabética, ignorando acento", () => {
    expect(nomes(ordenarProdutos(lista, "nome"))).toEqual(["Atum", "Brócolis", "Calabresa"])
  })

  test("menor e maior preço", () => {
    expect(nomes(ordenarProdutos(lista, "menor-preco"))).toEqual(["Brócolis", "Calabresa", "Atum"])
    expect(nomes(ordenarProdutos(lista, "maior-preco"))).toEqual(["Atum", "Calabresa", "Brócolis"])
  })

  test("menor margem primeiro; sem custo vai para o fim", () => {
    expect(nomes(ordenarProdutos(lista, "menor-margem"))).toEqual(["Calabresa", "Brócolis", "Atum"])
  })

  test("não mexe na lista recebida", () => {
    const copia = [...lista]
    ordenarProdutos(lista, "nome")
    expect(lista).toEqual(copia)
  })
})
