import { describe, expect, test } from "vitest"
import { prazoDoAcompanhamento, previaDoAcompanhamento } from "./acompanhamento"
import { situacaoDoPedido } from "./pedido"
import type { Pedido } from "./sacola"

const CRIADO = new Date("2026-11-08T21:00:00-03:00").getTime()
const depois = (segundos: number) => CRIADO + segundos * 1000

function pedido(mudancas: Partial<Pedido> = {}): Pedido {
  return {
    numero: 2234,
    itens: [],
    subtotal: 80,
    taxaEntrega: 8,
    total: 88,
    criadoEm: CRIADO,
    tipo: "entrega",
    pagamento: "dinheiro",
    ...mudancas,
  }
}

const prazo = (dados: Pedido, agora: number) =>
  prazoDoAcompanhamento(dados, situacaoDoPedido(dados, agora))

describe("prazoDoAcompanhamento", () => {
  test("enquanto o pedido anda, mostra a faixa de horário da entrega", () => {
    expect(prazo(pedido(), depois(10))).toEqual({ rotulo: "Previsão", valor: "21:35 – 21:50" })
  })

  test("na retirada, a faixa é a do pedido pronto", () => {
    expect(prazo(pedido({ tipo: "retirada" }), depois(10))).toEqual({
      rotulo: "Previsão",
      valor: "21:20 – 21:30",
    })
  })

  test("entregue, mostra a hora em que chegou", () => {
    expect(prazo(pedido(), depois(120))).toEqual({ rotulo: "Entregue às", valor: "21:42" })
  })

  test("retirado, mostra a hora em que foi buscado", () => {
    expect(prazo(pedido({ tipo: "retirada" }), depois(120))).toEqual({
      rotulo: "Retirado às",
      valor: "21:25",
    })
  })

  test("no Pix ainda sem pagar, a previsão conta a partir do pagamento", () => {
    const comPix = pedido({ pagamento: "pix", criadoEm: depois(-50) })
    expect(prazo(comPix, depois(-45))).toEqual({ rotulo: "Previsão", valor: "21:34 – 21:49" })
  })
})

describe("no salão com horário marcado", () => {
  const marcado = pedido({
    tipo: "retirada",
    agendamento: { inicio: "2026-11-09T15:00:00-03:00", duracaoMin: 60 },
  })

  test("a régua mostra o horário marcado em vez da previsão", () => {
    expect(prazoDoAcompanhamento(marcado, situacaoDoPedido(marcado, depois(10)), CRIADO)).toEqual({
      rotulo: "Seu horário",
      valor: "amanhã às 15:00",
    })
  })
})

describe("previaDoAcompanhamento", () => {
  test("a caminho, mostra a etapa e a contagem para chegar", () => {
    expect(previaDoAcompanhamento(pedido(), depois(16), "pizzaria")).toEqual({
      estado: "Saiu para entrega",
      detalhe: "Chega em ~20 min",
    })
  })

  test("no preparo, mostra a etapa e a previsão", () => {
    expect(previaDoAcompanhamento(pedido(), depois(10), "pizzaria")).toEqual({
      estado: "No forno",
      detalhe: "Previsão 21:35 – 21:50",
    })
  })

  test("concluído, mostra a hora em que chegou", () => {
    expect(previaDoAcompanhamento(pedido(), depois(120), "pizzaria")).toEqual({
      estado: "Entregue",
      detalhe: "Entregue às 21:42",
    })
  })
})
