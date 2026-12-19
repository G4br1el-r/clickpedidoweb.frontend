import { describe, expect, test } from "vitest"
import { PEDIDOS_DE_TESTE } from "./pedidos-de-teste"
import { pedidosEscondidos } from "./pedidos-escondidos"

describe("pedidosEscondidos", () => {
  test("conta os pedidos do período sem filtro nenhum", () => {
    expect(
      pedidosEscondidos(PEDIDOS_DE_TESTE, { status: ["cancelado"], tipos: ["mesa"] }).total,
    ).toBe(8)
  })

  test("diz quantos voltam ao tirar cada filtro sozinho", () => {
    expect(
      pedidosEscondidos(PEDIDOS_DE_TESTE, { status: ["cancelado"], tipos: ["mesa"] }).filtros,
    ).toEqual([
      { chave: "status", quantos: 1 },
      { chave: "tipos", quantos: 1 },
    ])
  })

  test("deixa de fora o filtro que, tirado sozinho, não traz nada, e põe o que mais traz na frente", () => {
    expect(
      pedidosEscondidos(PEDIDOS_DE_TESTE, { busca: "nada assim", status: ["concluido"] }).filtros,
    ).toEqual([{ chave: "busca", quantos: 5 }])
  })

  test("lista vazia e busca em branco não contam como filtro", () => {
    expect(pedidosEscondidos(PEDIDOS_DE_TESTE, { busca: "", status: [] }).filtros).toEqual([])
  })
})
