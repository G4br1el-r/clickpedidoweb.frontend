import { describe, expect, test } from "vitest"
import type { ItemPedido, Pedido, StatusPedido, TipoPedido } from "../dados/tipos"
import {
  colunasDaCozinha,
  cozinhaJaPreparou,
  type FiltroCozinha,
  itensDaCozinha,
  kpisDaCozinha,
  listaDaCozinha,
  minutosEmPreparo,
  minutosNaCozinha,
  pedidosDaCozinhaDeHoje,
  rodadasNaCozinha,
  rodadasNovas,
  urgenciaNaCozinha,
} from "./cozinha"
import { AGORA_DE_TESTE as AGORA, PEDIDOS_DE_TESTE } from "./pedidos-de-teste"

const base = PEDIDOS_DE_TESTE[2]

const minutosAtras = (minutos: number) => new Date(AGORA.getTime() - minutos * 60_000).toISOString()

function item(nome: string, rodada?: number, vaiParaCozinha?: boolean, lancadoHa?: number) {
  return {
    id: nome,
    produtoId: nome,
    nome,
    quantidade: 1,
    precoUnitario: 10,
    opcoes: [],
    total: 10,
    ...(rodada === undefined ? {} : { rodada }),
    ...(vaiParaCozinha === undefined ? {} : { vaiParaCozinha }),
    ...(lancadoHa === undefined ? {} : { lancadoEm: minutosAtras(lancadoHa) }),
  } satisfies ItemPedido
}

function pedido(
  id: number,
  status: StatusPedido,
  minutos: number,
  tipo: TipoPedido = "entrega",
  itens: ItemPedido[] = [item("Pizza")],
): Pedido {
  const criadoEm = minutosAtras(minutos)
  return { ...base, id, numero: id, status, tipo, itens, criadoEm, atualizadoEm: criadoEm }
}

const prontoHaSegundos = (pedidoBase: Pedido, segundos: number): Pedido => ({
  ...pedidoBase,
  atualizadoEm: new Date(AGORA.getTime() - segundos * 1000).toISOString(),
})

const nomes = (itens: ItemPedido[]) => itens.map((item) => item.nome)

describe("cozinhaJaPreparou", () => {
  test("item que foi para a cozinha, com a comanda em preparo ou pronta", () => {
    const pizza = item("Pizza", 1, true)
    expect(cozinhaJaPreparou(pedido(1, "em-preparo", 5, "mesa", [pizza]), pizza)).toBe(true)
    expect(cozinhaJaPreparou(pedido(1, "pronto", 5, "mesa", [pizza]), pizza)).toBe(true)
  })

  test("ainda não começou, ou o item não passa pela cozinha", () => {
    const pizza = item("Pizza", 1, true)
    const agua = item("Água", 1, false)
    expect(cozinhaJaPreparou(pedido(1, "recebido", 5, "mesa", [pizza]), pizza)).toBe(false)
    expect(cozinhaJaPreparou(pedido(1, "pronto", 5, "mesa", [agua]), agua)).toBe(false)
  })
})

describe("itensDaCozinha", () => {
  test("pedido do site: tudo vai para a cozinha numa rodada só", () => {
    const { atuais, anteriores } = itensDaCozinha(
      pedido(1, "recebido", 5, "entrega", [item("Pizza"), item("Esfiha")]),
    )
    expect(nomes(atuais)).toEqual(["Pizza", "Esfiha"])
    expect(anteriores).toEqual([])
  })

  test("comanda: só a última rodada enviada; as anteriores ficam como já servidas", () => {
    const comanda = pedido(2, "recebido", 60, "mesa", [
      item("Pizza", 1, true),
      item("Cerveja", 1, false),
      item("Batata", 2, true),
      item("Refrigerante", 3, false),
    ])
    const { atuais, anteriores } = itensDaCozinha(comanda)
    expect(nomes(atuais)).toEqual(["Batata"])
    expect(nomes(anteriores)).toEqual(["Pizza"])
  })

  test("comanda só com bebidas não tem nada para a cozinha", () => {
    const comanda = pedido(3, "pronto", 10, "mesa", [item("Cerveja", 1, false)])
    expect(itensDaCozinha(comanda)).toEqual({ atuais: [], anteriores: [] })
  })
})

const QUADRO = [
  pedido(10, "recebido", 3),
  pedido(11, "recebido", 9, "retirada"),
  // Comanda antiga com rodada nova: conta da hora em que a rodada foi lançada.
  pedido(12, "recebido", 90, "mesa", [item("Pizza", 1, true), item("Batata", 2, true, 6)]),
  pedido(13, "em-preparo", 20, "mesa"),
  prontoHaSegundos(pedido(14, "pronto", 12), 30),
  // Pronto há mais de 90 segundos: já saiu da tela da cozinha.
  prontoHaSegundos(pedido(15, "pronto", 40, "mesa"), 120),
  pedido(16, "saiu-para-entrega", 30),
  pedido(17, "concluido", 60),
  pedido(18, "aguardando-pagamento", 1),
  pedido(19, "em-preparo", 30, "atendimento"),
  pedido(20, "recebido", 4, "mesa", [item("Cerveja", 1, false)]),
]

const resumo = (colunas: ReturnType<typeof colunasDaCozinha>) =>
  colunas.map((coluna) => [coluna.titulo, coluna.pedidos.map((item) => item.id)])

describe("colunasDaCozinha", () => {
  test("a fazer, preparando e prontos, do que chegou primeiro ao último", () => {
    expect(resumo(colunasDaCozinha(QUADRO, "todos", AGORA))).toEqual([
      ["A fazer", [11, 12, 10]],
      ["Preparando", [13]],
      ["Prontos", [14]],
    ])
  })

  test("o pronto sai da coluna depois do tempo escolhido", () => {
    const prontos = (segundos: number) =>
      colunasDaCozinha(QUADRO, "todos", AGORA, segundos)[2].pedidos.map((p) => p.id)

    expect(prontos(90)).toEqual([14])
    expect(prontos(150)).toEqual([15, 14])
    expect(prontos(20)).toEqual([])
  })

  test("filtros: mesas, entrega (sem retirada) e retirada", () => {
    const ids = (filtro: FiltroCozinha) =>
      colunasDaCozinha(QUADRO, filtro, AGORA).flatMap((coluna) => coluna.pedidos.map((p) => p.id))
    expect(ids("mesas")).toEqual([12, 13])
    expect(ids("entrega")).toEqual([10, 14])
    expect(ids("retirada")).toEqual([11])
  })
})

describe("listaDaCozinha", () => {
  test("uma lista só, do que chegou primeiro ao último, com os prontos que ainda estão no tempo", () => {
    const lista = listaDaCozinha(colunasDaCozinha(QUADRO, "todos", AGORA))

    expect(lista.map((pedidoDaLista) => pedidoDaLista.id)).toEqual([13, 14, 11, 12, 10])
  })
})

describe("rodadasNovas", () => {
  test("pedido novo e rodada nova de uma comanda que já estava na tela tocam o alerta", () => {
    const antes = rodadasNaCozinha([
      QUADRO[0],
      pedido(12, "pronto", 90, "mesa", [item("Pizza", 1, true)]),
    ])
    // A comanda 20 só tem bebida: não chega nada na cozinha, nada toca.
    const depois = [QUADRO[0], QUADRO[1], QUADRO[2], QUADRO[3], QUADRO[10]]
    expect(rodadasNovas(antes, depois)).toEqual([":11:1", ":12:2"])
  })

  test("a mesma rodada com o mesmo id em outra filial é rodada nova", () => {
    const doCentro = { ...QUADRO[0], filialId: "pizzaria-centro" }
    const daZonaSul = { ...QUADRO[0], filialId: "pizzaria-zona-sul" }
    const antes = rodadasNaCozinha([doCentro])
    expect(rodadasNovas(antes, [doCentro, daZonaSul])).toEqual(["pizzaria-zona-sul:10:1"])
  })
})

describe("minutosEmPreparo", () => {
  const emPreparo = (historico: Pedido["historico"], atualizadoEm = minutosAtras(1)): Pedido => ({
    ...base,
    status: "em-preparo",
    historico,
    atualizadoEm,
  })

  test("conta desde o momento em que o preparo começou, não desde a chegada", () => {
    const pedido = emPreparo([
      { status: "recebido", em: minutosAtras(30) },
      { status: "em-preparo", em: minutosAtras(12) },
    ])

    expect(minutosEmPreparo(pedido, AGORA)).toBe(12)
  })

  test("sem histórico do preparo, usa a última atualização do pedido", () => {
    expect(minutosEmPreparo(emPreparo([], minutosAtras(7)), AGORA)).toBe(7)
  })

  test("se o preparo recomeçou, vale o último início", () => {
    const pedido = emPreparo([
      { status: "em-preparo", em: minutosAtras(40) },
      { status: "recebido", em: minutosAtras(20) },
      { status: "em-preparo", em: minutosAtras(3) },
    ])

    expect(minutosEmPreparo(pedido, AGORA)).toBe(3)
  })

  test("pedido que não está em preparo não tem tempo de preparo", () => {
    expect(minutosEmPreparo({ ...base, status: "recebido" }, AGORA)).toBeNull()
    expect(minutosEmPreparo({ ...base, status: "pronto" }, AGORA)).toBeNull()
  })
})

describe("urgenciaNaCozinha", () => {
  test("âmbar a partir de 15 minutos e vermelho a partir de 25, contando da rodada", () => {
    expect(urgenciaNaCozinha(pedido(1, "recebido", 14), AGORA)).toBe("normal")
    expect(urgenciaNaCozinha(pedido(1, "recebido", 15), AGORA)).toBe("atencao")
    expect(urgenciaNaCozinha(pedido(1, "em-preparo", 25), AGORA)).toBe("atrasado")
    expect(urgenciaNaCozinha(QUADRO[2], AGORA)).toBe("normal")
  })

  test("tempo em minutos desde a chegada à cozinha", () => {
    expect(minutosNaCozinha(QUADRO[2], AGORA)).toBe(6)
    expect(minutosNaCozinha(pedido(1, "recebido", 9), AGORA)).toBe(9)
  })
})

describe("kpisDaCozinha", () => {
  const doDia = [
    pedido(1, "recebido", 5),
    pedido(2, "em-preparo", 10),
    prontoHaSegundos(pedido(3, "pronto", 12), 30),
    pedido(4, "concluido", 40),
    pedido(5, "concluido", 60),
    pedido(6, "cancelado", 20),
    pedido(7, "concluido", 60 * 30),
  ]

  test("a fazer, preparando, prontos e o que a cozinha já entregou hoje", () => {
    const kpis = kpisDaCozinha(colunasDaCozinha(doDia, "todos", AGORA), doDia, AGORA).map(
      ({ titulo, total }) => [titulo, total] as const,
    )

    expect(kpis).toEqual([
      ["A fazer", 1],
      ["Preparando", 1],
      ["Prontos", 1],
      ["Concluídos hoje", 2],
    ])
  })

  test("pedido sem nada para a cozinha não entra nos concluídos", () => {
    const sem = [pedido(8, "concluido", 30, "entrega", [item("Suco", 1, false)])]

    const total = kpisDaCozinha(colunasDaCozinha(sem, "todos", AGORA), sem, AGORA).at(-1)?.total

    expect(total).toBe(0)
  })
})

describe("pedidosDaCozinhaDeHoje", () => {
  test("o que passou pela cozinha hoje, do mais novo ao mais antigo, sem o salão nem o de ontem", () => {
    const lista = pedidosDaCozinhaDeHoje(
      [
        pedido(1, "recebido", 5),
        pedido(2, "concluido", 40),
        pedido(3, "concluido", 60 * 30),
        pedido(4, "pronto", 20, "atendimento"),
        pedido(5, "concluido", 30, "entrega", [item("Suco", 1, false)]),
      ],
      AGORA,
    )

    expect(lista.map(({ id }) => id)).toEqual([1, 2])
  })
})
