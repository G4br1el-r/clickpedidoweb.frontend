import { describe, expect, it } from "vitest"
import type { Motoboy, Pedido } from "../dados/tipos"
import {
  alternarSelecao,
  cancelaveisDoLote,
  divisaoDoLote,
  entregasDoLote,
  motoboysDoLote,
  textoDoLote,
} from "./lote-pedidos"

function pedido(id: number, status: Pedido["status"], tipo: Pedido["tipo"] = "entrega") {
  return { id, numero: 400 + id, status, tipo } as Pedido
}

describe("divisaoDoLote", () => {
  it("separa quem tem próxima etapa de quem não tem", () => {
    const lote = [
      pedido(1, "recebido"),
      pedido(2, "em-preparo"),
      pedido(3, "concluido"),
      pedido(4, "cancelado"),
      pedido(5, "aguardando-pagamento"),
    ]
    const { avancaveis, parados } = divisaoDoLote(lote)
    expect(avancaveis.map((item) => item.id)).toEqual([1, 2])
    expect(parados.map((item) => item.id)).toEqual([3, 4, 5])
  })

  it("mesa pronta não avança: só conclui ao fechar a conta", () => {
    const { avancaveis, parados } = divisaoDoLote([pedido(1, "pronto", "mesa")])
    expect(avancaveis).toHaveLength(0)
    expect(parados).toHaveLength(1)
  })

  it("lote vazio não tem nada para avançar", () => {
    expect(divisaoDoLote([])).toEqual({ avancaveis: [], parados: [] })
  })
})

describe("textoDoLote", () => {
  it("um pedido", () => {
    expect(textoDoLote(1)).toBe("1 pedido selecionado")
  })

  it("vários pedidos", () => {
    expect(textoDoLote(5)).toBe("5 pedidos selecionados")
  })
})

describe("alternarSelecao", () => {
  it("marca o que não estava marcado", () => {
    expect([...alternarSelecao(new Set([1]), 2)]).toEqual([1, 2])
  })

  it("desmarca o que estava marcado", () => {
    expect([...alternarSelecao(new Set([1, 2]), 1)]).toEqual([2])
  })

  it("não altera o conjunto de origem", () => {
    const origem = new Set([1])
    alternarSelecao(origem, 2)
    expect([...origem]).toEqual([1])
  })

  it("serve também para chaves de texto das linhas consolidadas", () => {
    const marcado = alternarSelecao(new Set<string>(), "pizzaria-centro:7")
    expect([...alternarSelecao(marcado, "pizzaria-zona-sul:7")]).toEqual([
      "pizzaria-centro:7",
      "pizzaria-zona-sul:7",
    ])
    expect([...alternarSelecao(marcado, "pizzaria-centro:7")]).toEqual([])
  })
})

describe("cancelaveisDoLote", () => {
  it("deixa de fora quem já foi concluído ou cancelado", () => {
    const lote = [
      pedido(1, "concluido"),
      pedido(2, "cancelado"),
      pedido(3, "em-preparo"),
      pedido(4, "aguardando-pagamento"),
    ]
    expect(cancelaveisDoLote(lote).map((p) => p.id)).toEqual([3, 4])
  })
})

describe("entregasDoLote", () => {
  it("só entregas ainda abertas recebem motoboy", () => {
    const lote = [
      pedido(1, "em-preparo"),
      pedido(2, "em-preparo", "retirada"),
      pedido(3, "concluido"),
      pedido(4, "cancelado"),
      pedido(5, "saiu-para-entrega"),
    ]
    expect(entregasDoLote(lote).map((p) => p.id)).toEqual([1, 5])
  })
})

describe("motoboysDoLote", () => {
  const leo = { id: "leo", nome: "Léo", telefone: "1", ativo: true, filialId: "centro" } as Motoboy
  const bia = { id: "bia", nome: "Bia", telefone: "2", ativo: true, filialId: "norte" } as Motoboy
  const parado = {
    id: "zé",
    nome: "Zé",
    telefone: "3",
    ativo: false,
    filialId: "centro",
  } as Motoboy
  const da = (filialId: string) => ({ ...pedido(1, "em-preparo"), filialId }) as Pedido

  it("só os motoboys ativos da filial das entregas", () => {
    expect(motoboysDoLote([da("centro"), da("centro")], [leo, bia, parado])).toEqual([leo])
  })

  it("entregas de filiais diferentes não dividem motoboy", () => {
    expect(motoboysDoLote([da("centro"), da("norte")], [leo, bia])).toEqual([])
  })

  it("fora da visão consolidada, sem filial anotada, valem todos os ativos", () => {
    const semFilial = { ...leo, filialId: undefined } as Motoboy
    expect(motoboysDoLote([pedido(1, "em-preparo")], [semFilial, parado])).toEqual([semFilial])
  })
})
