import { describe, expect, test } from "vitest"
import type { ItemPedido, Pedido } from "../dados/tipos"
import {
  juntarItens,
  proximoNomeDeComanda,
  rotuloDaMesa,
  rotuloDoGrupo,
  separarItens,
  statusDaJuncao,
} from "./comandas"

function item(id: string, nome: string, quantidade: number, preco: number, rodada = 1): ItemPedido {
  return {
    id,
    produtoId: nome,
    nome,
    quantidade,
    precoUnitario: preco,
    opcoes: [],
    total: quantidade * preco,
    rodada,
    lancadoEm: `2026-11-13T20:0${rodada}:00.000Z`,
  }
}

function comanda(id: number, itens: ItemPedido[], status: Pedido["status"] = "pronto"): Pedido {
  return { id, status, itens, mesa: { id: "mesa-4", numero: 4 } } as Pedido
}

describe("rotuloDoGrupo", () => {
  test("une os números em ordem crescente", () => {
    expect(rotuloDoGrupo([6, 4, 5])).toBe("4+5+6")
  })

  test("uma mesa só vira o próprio número", () => {
    expect(rotuloDoGrupo([4])).toBe("4")
  })
})

describe("rotuloDaMesa", () => {
  test("mesa solta sem nome de comanda: só 'Mesa 4'", () => {
    expect(rotuloDaMesa({ mesa: { id: "m", numero: 4 } })).toBe("Mesa 4")
  })

  test("grupo com nome da comanda: 'Mesa 4+5+6 · Casal A'", () => {
    expect(
      rotuloDaMesa({ mesa: { id: "m", numero: 4, grupo: "4+5+6", nomeComanda: "Casal A" } }),
    ).toBe("Mesa 4+5+6 · Casal A")
  })

  test("pedido sem mesa não tem rótulo", () => {
    expect(rotuloDaMesa({})).toBe("")
  })
})

describe("proximoNomeDeComanda", () => {
  test("a primeira é 'Comanda 1' e as seguintes contam a partir das abertas", () => {
    expect(proximoNomeDeComanda([])).toBe("Comanda 1")
    expect(proximoNomeDeComanda([{ nome: "Comanda 1" }, { nome: "Casal A" }])).toBe("Comanda 3")
  })

  test("não repete um nome que já existe", () => {
    expect(proximoNomeDeComanda([{ nome: "Comanda 2" }])).toBe("Comanda 3")
  })
})

describe("statusDaJuncao", () => {
  test("vale o mais atrasado: a cozinha ainda tem o que fazer", () => {
    expect(statusDaJuncao(["pronto", "recebido"])).toBe("recebido")
    expect(statusDaJuncao(["pronto", "em-preparo"])).toBe("em-preparo")
    expect(statusDaJuncao(["pronto", "pronto"])).toBe("pronto")
  })
})

describe("juntarItens", () => {
  test("soma os itens das comandas, com id novo, mantendo rodada e hora", () => {
    const a = comanda(1, [item("1-1-1", "Pizza", 1, 40), item("1-2-1", "Suco", 2, 8, 2)])
    const b = comanda(2, [item("2-1-1", "Pizza", 1, 40)])

    const itens = juntarItens([a, b], 1)

    expect(itens.map(({ id, nome, rodada }) => [id, nome, rodada])).toEqual([
      ["1-1-1", "Pizza", 1],
      ["1-1-2", "Pizza", 1],
      ["1-2-1", "Suco", 2],
    ])
    expect(itens.reduce((soma, atual) => soma + atual.total, 0)).toBe(96)
  })

  test("não altera as comandas de origem", () => {
    const a = comanda(1, [item("1-1-1", "Pizza", 1, 40)])
    const b = comanda(2, [item("2-1-1", "Suco", 1, 8)])

    juntarItens([a, b], 1)

    expect(b.itens[0].id).toBe("2-1-1")
  })
})

describe("separarItens", () => {
  const itens = [item("7-1-1", "Pizza", 2, 40), item("7-1-2", "Suco", 1, 8)]

  test("move a quantidade escolhida: o item parte em dois, com os totais refeitos", () => {
    const { ficam, vao } = separarItens(itens, [{ itemId: "7-1-1", quantidade: 1 }], 9)

    expect(ficam.map(({ id, quantidade, total }) => [id, quantidade, total])).toEqual([
      ["7-1-1", 1, 40],
      ["7-1-2", 1, 8],
    ])
    expect(vao.map(({ id, quantidade, total }) => [id, quantidade, total])).toEqual([
      ["9-1-1", 1, 40],
    ])
  })

  test("levar o item inteiro tira ele da comanda de origem", () => {
    const { ficam, vao } = separarItens(itens, [{ itemId: "7-1-2", quantidade: 1 }], 9)

    expect(ficam.map(({ id }) => id)).toEqual(["7-1-1"])
    expect(vao.map(({ nome }) => nome)).toEqual(["Suco"])
  })

  test("recusa mais do que o item tem, item que não existe e seleção vazia", () => {
    expect(() => separarItens(itens, [{ itemId: "7-1-1", quantidade: 3 }], 9)).toThrow(
      "Quantidade maior do que a comanda tem.",
    )
    expect(() => separarItens(itens, [{ itemId: "x", quantidade: 1 }], 9)).toThrow(
      "Item não encontrado na comanda",
    )
    expect(() => separarItens(itens, [], 9)).toThrow("Escolha o que vai para a nova comanda.")
  })

  test("recusa levar tudo: a comanda de origem não pode ficar vazia", () => {
    expect(() =>
      separarItens(
        itens,
        [
          { itemId: "7-1-1", quantidade: 2 },
          { itemId: "7-1-2", quantidade: 1 },
        ],
        9,
      ),
    ).toThrow("Deixe pelo menos um item na comanda de origem.")
  })
})
