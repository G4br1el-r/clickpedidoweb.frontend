import { describe, expect, test } from "vitest"
import type { Pedido, StatusPedido, TipoPedido } from "../dados/tipos"
import {
  colunasDaFila,
  colunasVisiveisDaFila,
  contagemPorStatus,
  listaDaFila,
  novosPedidos,
  pedidosDeHoje,
  resumoDaFila,
  textoCobranca,
  urgencia,
} from "./fila"
import { AGORA_DE_TESTE as AGORA, PEDIDOS_DE_TESTE } from "./pedidos-de-teste"

const base = PEDIDOS_DE_TESTE[2]
function pedido(
  id: number,
  status: StatusPedido,
  minutosAtras: number,
  tipo: TipoPedido = "entrega",
): Pedido {
  const criadoEm = new Date(AGORA.getTime() - minutosAtras * 60_000).toISOString()
  return { ...base, id, numero: id, status, tipo, criadoEm, atualizadoEm: criadoEm }
}

const FILA = [
  pedido(10, "recebido", 3),
  pedido(11, "recebido", 9, "retirada"),
  pedido(12, "em-preparo", 20),
  pedido(13, "pronto", 35, "mesa"),
  pedido(14, "saiu-para-entrega", 50),
  pedido(15, "concluido", 90),
  pedido(16, "aguardando-pagamento", 1),
]

const resumo = (colunas: ReturnType<typeof colunasDaFila>) =>
  colunas.map((coluna) => [coluna.titulo, coluna.pedidos.map((item) => item.id)])

describe("colunasDaFila", () => {
  test("comida: novos, em preparo, prontos e a caminho, do mais antigo ao mais novo", () => {
    expect(resumo(colunasDaFila(FILA, "pizzaria", AGORA))).toEqual([
      ["Novos", [11, 10]],
      ["Em preparo", [12]],
      ["Prontos", [13]],
      ["A caminho", [14]],
    ])
  })

  test("salão: agendados de hoje pela hora marcada e em atendimento", () => {
    const marcado = (id: number, status: StatusPedido, inicio: Date): Pedido => ({
      ...pedido(id, status, 60 * 24, "atendimento"),
      agendamento: { inicio: inicio.toISOString(), duracaoMin: 60 },
    })
    const agenda = [
      marcado(20, "recebido", new Date(2026, 10, 13, 21, 30)),
      marcado(21, "recebido", new Date(2026, 10, 13, 20, 45)),
      marcado(22, "recebido", new Date(2026, 10, 14, 10, 0)),
      marcado(23, "em-preparo", new Date(2026, 10, 13, 20, 0)),
      marcado(24, "em-preparo", new Date(2026, 10, 13, 19, 30)),
    ]
    expect(resumo(colunasDaFila(agenda, "salao", AGORA))).toEqual([
      ["Agendados", [21, 20]],
      ["Em atendimento", [24, 23]],
    ])
  })

  test("salão: quem ficou para trás de um dia anterior continua em Agendados, atrasado", () => {
    const ontem: Pedido = {
      ...pedido(25, "recebido", 60 * 30, "atendimento"),
      agendamento: { inicio: new Date(2026, 10, 12, 15, 0).toISOString(), duracaoMin: 60 },
    }
    const hoje: Pedido = {
      ...pedido(26, "recebido", 60, "atendimento"),
      agendamento: { inicio: new Date(2026, 10, 13, 21, 0).toISOString(), duracaoMin: 60 },
    }
    const [agendados] = colunasDaFila([hoje, ontem], "salao", AGORA)
    expect(agendados.pedidos.map((item) => item.id)).toEqual([25, 26])
    expect(urgencia(ontem, AGORA)).toBe("atrasado")
  })
})

describe("colunasVisiveisDaFila e listaDaFila", () => {
  const prontoHa = (segundos: number) => ({
    ...pedido(13, "pronto", 35, "mesa"),
    atualizadoEm: new Date(AGORA.getTime() - segundos * 1000).toISOString(),
  })
  const fila = (...extras: Pedido[]) => [...FILA.filter((p) => p.id !== 13), ...extras]
  const colunas = (pronto: Pedido) => colunasDaFila(fila(pronto), "pizzaria", AGORA)

  test("o pronto sai da coluna quando passa o tempo escolhido", () => {
    const ids = (segundos: number) =>
      colunasVisiveisDaFila(colunas(prontoHa(100)), AGORA, segundos)[2].pedidos.map((p) => p.id)

    expect(ids(90)).toEqual([])
    expect(ids(120)).toEqual([13])
    expect(ids(0)).toEqual([13])
  })

  test("as outras colunas não mudam", () => {
    const visiveis = colunasVisiveisDaFila(colunas(prontoHa(100)), AGORA, 90)

    expect(visiveis.map((coluna) => coluna.pedidos.length)).toEqual([2, 1, 0, 1])
  })

  test("a lista única vem do mais antigo ao mais novo", () => {
    const lista = listaDaFila(colunasVisiveisDaFila(colunas(prontoHa(10)), AGORA, 90))

    expect(lista.map((item) => item.id)).toEqual([14, 13, 12, 11, 10])
  })
})

describe("urgencia", () => {
  test("âmbar a partir de 25 minutos e vermelho a partir de 40", () => {
    expect(urgencia(pedido(1, "recebido", 24), AGORA)).toBe("normal")
    expect(urgencia(pedido(1, "em-preparo", 25), AGORA)).toBe("atencao")
    expect(urgencia(pedido(1, "pronto", 40), AGORA)).toBe("atrasado")
  })

  test("no salão, atrasa quem passou da hora marcada e não começou", () => {
    const atrasado = {
      ...pedido(1, "recebido", 120, "atendimento"),
      agendamento: { inicio: new Date(2026, 10, 13, 20, 0).toISOString(), duracaoMin: 60 },
    }
    expect(urgencia(atrasado, AGORA)).toBe("atrasado")
  })
})

describe("textoCobranca", () => {
  test("pago, a cobrar com troco e aguardando pagamento online", () => {
    expect(textoCobranca({ ...base, situacaoPagamento: "pago", pagamento: "pix" })).toBe(
      "Pago · Pix",
    )
    expect(
      textoCobranca({
        ...base,
        total: 51,
        situacaoPagamento: "na-entrega",
        pagamento: "dinheiro",
        trocoPara: 100,
      }),
    ).toBe("Cobrar R$ 51,00 · Dinheiro · troco para R$ 100,00")
    expect(
      textoCobranca({
        ...base,
        total: 51,
        situacaoPagamento: "na-entrega",
        pagamento: "cartao-na-entrega",
      }),
    ).toBe("Cobrar R$ 51,00 · Cartão na maquininha")
    expect(textoCobranca({ ...base, situacaoPagamento: "pendente", pagamento: "pix" })).toBe(
      "Aguardando pagamento · Pix",
    )
  })
})

describe("novosPedidos", () => {
  test("pedidos novos que ainda não estavam na fila, pela chave da linha", () => {
    expect(novosPedidos(new Set([":10"]), FILA)).toEqual([":11"])
  })

  test("o mesmo id em outra filial conta como pedido novo", () => {
    const daZonaSul = { ...FILA[0], filialId: "pizzaria-zona-sul" }
    const doCentro = { ...FILA[0], filialId: "pizzaria-centro" }
    expect(novosPedidos(new Set(["pizzaria-centro:10"]), [doCentro, daZonaSul])).toEqual([
      "pizzaria-zona-sul:10",
    ])
  })
})

describe("resumoDaFila", () => {
  test("em andamento, concluídos hoje e aguardando pagamento", () => {
    expect(resumoDaFila(FILA, "pizzaria", AGORA)).toEqual({
      emAndamento: 5,
      concluidosHoje: 1,
      aguardandoPagamento: 1,
    })
  })
})

describe("contagemPorStatus", () => {
  const todos = [...FILA, pedido(17, "cancelado", 30), pedido(18, "cancelado", 60 * 30)]

  test("conta todos os status: o que anda na fila e o que se encerrou hoje", () => {
    const contagem = contagemPorStatus(todos, "pizzaria", AGORA).map(
      ({ titulo, total }) => [titulo, total] as const,
    )

    expect(contagem).toEqual([
      ["Aguardando pagamento", 1],
      ["Novos", 2],
      ["Em preparo", 1],
      ["Prontos", 1],
      ["A caminho", 1],
      ["Concluídos hoje", 1],
      ["Cancelados hoje", 1],
    ])
  })

  test("sem entrega no segmento, não tem 'A caminho'", () => {
    const titulos = contagemPorStatus([], "salao", AGORA).map(({ titulo }) => titulo)

    expect(titulos).toEqual([
      "Aguardando pagamento",
      "Agendados",
      "Em atendimento",
      "Concluídos hoje",
      "Cancelados hoje",
    ])
  })

  test("o mesmo pedido que aparece em duas leituras conta uma vez", () => {
    const duplicado = [...FILA, ...FILA]

    expect(
      contagemPorStatus(duplicado, "pizzaria", AGORA).find((item) => item.titulo === "Novos"),
    ).toMatchObject({ total: 2 })
  })
})

describe("pedidosDeHoje", () => {
  test("junta o que anda na fila com o que se encerrou hoje, do mais novo ao mais antigo, sem repetir", () => {
    const ontem = pedido(19, "concluido", 60 * 30)
    const lista = pedidosDeHoje([...FILA, ...FILA, ontem], AGORA)

    expect(lista.map(({ id }) => id)).toEqual([16, 10, 11, 12, 13, 14, 15])
  })
})
