import { describe, expect, test } from "vitest"
import { buscarNaPaleta } from "./busca-da-paleta"
import type { Pedido, Produto } from "./dados/tipos"

const pedido = (dados: Partial<Pedido> & Pick<Pedido, "id" | "numero">): Pedido =>
  ({
    tipo: "entrega",
    status: "recebido",
    cliente: { nome: "Cliente", telefone: "11999990000" },
    total: 50,
    ...dados,
  }) as Pedido

const produto = (id: string, nome: string): Produto => ({ id, nome }) as Produto

const pedidos = [
  pedido({ id: 1, numero: 112, cliente: { nome: "Ana Souza", telefone: "11987654321" } }),
  pedido({ id: 2, numero: 12, cliente: { nome: "João Pereira", telefone: "11911112222" } }),
  pedido({
    id: 3,
    numero: 40,
    filialId: "jardim",
    cliente: { nome: "Mariana Lima", telefone: "11933334444" },
  }),
]
const produtos = [
  produto("p1", "Pizza Calabresa"),
  produto("p2", "Pão de Alho"),
  produto("p3", "Coca-Cola 2L"),
]

describe("buscarNaPaleta", () => {
  test("sem termo, ou com uma letra só, não busca nada", () => {
    expect(buscarNaPaleta("", { pedidos, produtos })).toEqual({ pedidos: [], produtos: [] })
    expect(buscarNaPaleta("p", { pedidos, produtos })).toEqual({ pedidos: [], produtos: [] })
  })

  test("número com ou sem # acha o pedido, o exato primeiro", () => {
    const { pedidos: achados } = buscarNaPaleta("#12", { pedidos, produtos })
    expect(achados.map((item) => item.numero)).toEqual([12, 112])
    expect(buscarNaPaleta("40", { pedidos, produtos }).pedidos.map((item) => item.id)).toEqual([
      "3",
    ])
  })

  test("nome do cliente sem acento acha o pedido e leva para ele, com a filial", () => {
    const { pedidos: achados } = buscarNaPaleta("joao", { pedidos, produtos })
    expect(achados).toEqual([
      expect.objectContaining({
        id: "2",
        titulo: "Pedido #12 · João Pereira",
        href: "/admin/pedidos?pedido=2",
      }),
    ])
    expect(buscarNaPaleta("mariana", { pedidos, produtos }).pedidos[0]?.href).toBe(
      "/admin/pedidos?pedido=3&filial=jardim",
    )
  })

  test("o final do telefone acha o pedido", () => {
    expect(buscarNaPaleta("4321", { pedidos, produtos }).pedidos.map((item) => item.id)).toEqual([
      "1",
    ])
  })

  test("produto pelo nome, sem acento, leva para a edição no cardápio", () => {
    expect(buscarNaPaleta("pao", { pedidos, produtos }).produtos).toEqual([
      { id: "p2", titulo: "Pão de Alho", href: "/admin/cardapio?produto=p2" },
    ])
  })

  test("produto de outra filial leva a filial junto", () => {
    const daFilial = { ...produto("p9", "Pizza Doce"), filialId: "jardim" }
    expect(buscarNaPaleta("doce", { pedidos, produtos: [daFilial] }).produtos[0]).toEqual({
      id: "p9",
      titulo: "Pizza Doce",
      href: "/admin/cardapio?produto=p9&filial=jardim",
      filialId: "jardim",
    })
  })

  test("traz no máximo cinco de cada", () => {
    const muitos = Array.from({ length: 8 }, (_, indice) =>
      produto(`x${indice}`, `Pizza ${indice}`),
    )
    expect(buscarNaPaleta("pizza", { pedidos, produtos: muitos }).produtos).toHaveLength(5)
  })
})
