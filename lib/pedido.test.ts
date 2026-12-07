import { afterEach, describe, expect, test } from "vitest"
import { useLojaAtual } from "./loja-atual"
import {
  avisoDaEtapa,
  codigoPix,
  descricaoDoTroco,
  etaDaEntrega,
  etapasDoPedido,
  horario,
  horariosDasEtapas,
  pedidosDoAparelho,
  pixExpirado,
  previsaoDoPedido,
  progressoDaRota,
  progressoDoPix,
  proximaMudanca,
  situacaoDoPedido,
  statusDoPedido,
  tempoRestantePix,
  tituloDaAba,
} from "./pedido"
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
    pagamento: "pix",
    ...mudancas,
  }
}

describe("etapasDoPedido", () => {
  test("na entrega, o pedido sai para entrega e termina entregue", () => {
    expect(etapasDoPedido("entrega", "pizzaria").map(({ titulo }) => titulo)).toEqual([
      "Pedido recebido",
      "No forno",
      "Saiu para entrega",
      "Entregue",
    ])
  })

  test("na retirada, o pedido fica pronto para retirar e termina retirado", () => {
    expect(etapasDoPedido("retirada", "pizzaria")).toEqual([
      { titulo: "Pedido recebido", texto: "A loja já viu seu pedido." },
      { titulo: "No forno", texto: "Sua pizza está no forno a lenha." },
      { titulo: "Pronto para retirar", texto: "Pode vir buscar no balcão." },
      { titulo: "Retirado", texto: "Bom apetite! Obrigado pela preferência." },
    ])
  })

  test("pedido antigo, sem tipo, é tratado como entrega", () => {
    expect(etapasDoPedido(undefined, "pizzaria")[2].titulo).toBe("Saiu para entrega")
  })

  test("o título do preparo fala o ofício de cada segmento", () => {
    expect(etapasDoPedido("entrega", "farmacia")[1].titulo).toBe("Separando")
    expect(etapasDoPedido("entrega", "acougue")[1].titulo).toBe("Na pesagem")
    expect(etapasDoPedido("entrega", "lanchonete")[1].titulo).toBe("Na chapa")
  })

  test("no salão com horário marcado, as etapas são agendado, confirmado, em atendimento e concluído", () => {
    expect(etapasDoPedido("retirada", "salao", true).map(({ titulo }) => titulo)).toEqual([
      "Agendado",
      "Confirmado",
      "Em atendimento",
      "Concluído",
    ])
  })
})

describe("horariosDasEtapas", () => {
  test("na entrega, espalha as etapas pela previsão média da loja (42,5 min)", () => {
    const momentos = [CRIADO, depois(6), depois(16), depois(28)]
    expect(horariosDasEtapas("entrega", momentos)).toEqual([
      CRIADO,
      CRIADO + 255_000,
      CRIADO + 1_402_500,
      CRIADO + 2_550_000,
    ])
  })

  test("na retirada, usa a previsão média de retirada (25 min)", () => {
    const momentos = [CRIADO, depois(6), depois(16), depois(28)]
    expect(horariosDasEtapas("retirada", momentos)).toEqual([
      CRIADO,
      CRIADO + 150_000,
      CRIADO + 825_000,
      CRIADO + 1_500_000,
    ])
  })
})

describe("etaDaEntrega", () => {
  const dados = pedido({ pagamento: "dinheiro" })
  const eta = (segundos: number, mudancas: Partial<Pedido> = {}) => {
    const alvo = { ...dados, ...mudancas }
    return etaDaEntrega(alvo.tipo, situacaoDoPedido(alvo, depois(segundos)), depois(segundos))
  }

  test("ao sair para entrega, faltam cerca de 20 minutos", () => {
    expect(eta(16)).toBe(20)
  })

  test("no meio do trajeto, cai para cerca de 10 minutos", () => {
    expect(eta(22)).toBe(10)
  })

  test("antes de sair e depois de entregue, não há contagem", () => {
    expect(eta(10)).toBeNull()
    expect(eta(60)).toBeNull()
  })

  test("na retirada não há entregador", () => {
    expect(eta(20, { tipo: "retirada" })).toBeNull()
  })
})

describe("progressoDaRota", () => {
  const situacao = (segundos: number) =>
    situacaoDoPedido(pedido({ pagamento: "dinheiro" }), depois(segundos))

  test("o entregador parte da loja e chega em casa junto com a etapa final", () => {
    expect(progressoDaRota(situacao(10), depois(10))).toBe(0)
    expect(progressoDaRota(situacao(16), depois(16))).toBe(0)
    expect(progressoDaRota(situacao(22), depois(22))).toBe(0.5)
    expect(progressoDaRota(situacao(28), depois(28))).toBe(1)
    expect(progressoDaRota(situacao(90), depois(90))).toBe(1)
  })
})

describe("avisoDaEtapa", () => {
  test("nada para dizer na primeira etapa", () => {
    expect(avisoDaEtapa("entrega", "pizzaria", 0)).toBeNull()
  })

  test("conta o que mudou, na língua do segmento", () => {
    expect(avisoDaEtapa("entrega", "pizzaria", 1)).toBe("Sua pizza está no forno a lenha.")
    expect(avisoDaEtapa("entrega", "pizzaria", 2)).toBe("Seu pedido saiu para entrega")
    expect(avisoDaEtapa("retirada", "farmacia", 2)).toBe("Seu pedido está pronto para retirar")
    expect(avisoDaEtapa("entrega", "pizzaria", 3)).toBe("Pedido entregue. Bom apetite!")
    expect(avisoDaEtapa("retirada", "acougue", 3)).toBe("Pedido retirado. Bom churrasco!")
  })

  test("no salão com horário marcado, fala de horário e atendimento", () => {
    expect(avisoDaEtapa("retirada", "salao", 1, true)).toBe("Seu horário foi confirmado")
    expect(avisoDaEtapa("retirada", "salao", 2, true)).toBe("Seu atendimento começou")
    expect(avisoDaEtapa("retirada", "salao", 3, true)).toBe("Atendimento concluído. Volte sempre!")
  })
})

describe("tituloDaAba", () => {
  test("a etapa em andamento e a loja do pedido", () => {
    expect(tituloDaAba("Saiu para entrega", "Casa da Pizza")).toBe(
      "Saiu para entrega · Casa da Pizza",
    )
  })
})

describe("statusDoPedido", () => {
  test("Pix sem pagar espera o pagamento", () => {
    expect(statusDoPedido(pedido(), depois(3), "pizzaria")).toMatchObject({
      chave: "pix",
      titulo: "Aguardando o Pix",
    })
  })

  test("cartão online confirma o pagamento", () => {
    expect(
      statusDoPedido(pedido({ pagamento: "cartao-online" }), depois(1), "pizzaria"),
    ).toMatchObject({ chave: "cartao", titulo: "Confirmando o pagamento" })
  })

  test("pago, o título é a etapa em andamento do segmento", () => {
    expect(statusDoPedido(pedido({ pagamento: "dinheiro" }), depois(10), "pizzaria")).toMatchObject(
      { chave: "etapa-1", titulo: "No forno", texto: "Sua pizza está no forno a lenha." },
    )
  })

  test("concluído, o título é o fim do pedido", () => {
    expect(
      statusDoPedido(pedido({ pagamento: "dinheiro" }), depois(120), "pizzaria"),
    ).toMatchObject({ chave: "etapa-3", titulo: "Entregue" })
  })
})

describe("validade do Pix", () => {
  test("expira 30 minutos depois do pedido", () => {
    expect(pixExpirado(CRIADO, depois(29 * 60))).toBe(false)
    expect(pixExpirado(CRIADO, depois(30 * 60))).toBe(true)
  })

  test("a barra de tempo vai de cheia a vazia", () => {
    expect(progressoDoPix(CRIADO, CRIADO)).toBe(1)
    expect(progressoDoPix(CRIADO, depois(15 * 60))).toBe(0.5)
    expect(progressoDoPix(CRIADO, depois(40 * 60))).toBe(0)
  })
})

describe("horario", () => {
  test("mostra hora e minuto com dois dígitos", () => {
    expect(horario(CRIADO)).toBe("21:00")
    expect(horario(new Date("2026-11-09T08:05:00-03:00").getTime())).toBe("08:05")
  })
})

describe("previsaoDoPedido", () => {
  test("na entrega, soma o tempo de entrega da loja ao início", () => {
    expect(previsaoDoPedido("entrega", CRIADO)).toBe("21:35 – 21:50")
  })

  test("na retirada, soma o tempo de retirada", () => {
    expect(previsaoDoPedido("retirada", CRIADO)).toBe("21:20 – 21:30")
  })
})

describe("codigoPix", () => {
  test("monta o copia e cola com número do pedido, total e nome da loja", () => {
    expect(codigoPix(pedido({ numero: 2234, total: 88 }))).toBe(
      "00020126580014br.gov.bcb.pix0136demo-clickpedido-22345204000053039865406" +
        "88.005802BR5913Casa da Pizza6009SAO PAULO62070503***6304DEMO",
    )
  })

  test("o total vai sempre com duas casas", () => {
    expect(codigoPix(pedido({ total: 49.9 }))).toContain("540649.905802BR")
  })
})

describe("tempoRestantePix", () => {
  test("o Pix vale 30 minutos a partir do pedido", () => {
    expect(tempoRestantePix(CRIADO, CRIADO)).toBe("30:00")
    expect(tempoRestantePix(CRIADO, depois(61))).toBe("28:59")
  })

  test("depois do prazo, fica parado em zero", () => {
    expect(tempoRestantePix(CRIADO, depois(31 * 60))).toBe("00:00")
  })

  test("pedido sem horário conta a partir de agora", () => {
    expect(tempoRestantePix(undefined, CRIADO)).toBe("30:00")
  })
})

describe("situacaoDoPedido", () => {
  test("no Pix, espera 14 s pelo pagamento antes de começar as etapas", () => {
    expect(situacaoDoPedido(pedido(), depois(13))).toEqual({
      pago: false,
      atual: -1,
      concluido: false,
      atualNaLista: 0,
      momentos: [depois(14), depois(20), depois(30), depois(42)],
      pagamentoAcabouDeConfirmar: false,
      criadoEm: CRIADO,
    })
    expect(situacaoDoPedido(pedido(), depois(14))).toMatchObject({ pago: true, atual: 0 })
  })

  test("depois de pago, avança as etapas aos 6, 16 e 28 s", () => {
    expect(situacaoDoPedido(pedido(), depois(20)).atual).toBe(1)
    expect(situacaoDoPedido(pedido(), depois(30)).atual).toBe(2)
    expect(situacaoDoPedido(pedido(), depois(42))).toMatchObject({
      atual: 3,
      concluido: true,
      atualNaLista: 4,
    })
  })

  test("no cartão online, a confirmação leva 5 s", () => {
    const cartao = pedido({ pagamento: "cartao-online" })
    expect(situacaoDoPedido(cartao, depois(4)).pago).toBe(false)
    expect(situacaoDoPedido(cartao, depois(5))).toMatchObject({
      pago: true,
      atual: 0,
      momentos: [depois(5), depois(11), depois(21), depois(33)],
    })
  })

  test("pago na entrega, as etapas começam na hora", () => {
    for (const pagamento of ["dinheiro", "maquininha"] as const) {
      expect(situacaoDoPedido(pedido({ pagamento }), CRIADO)).toMatchObject({
        pago: true,
        atual: 0,
        momentos: [CRIADO, depois(6), depois(16), depois(28)],
        pagamentoAcabouDeConfirmar: false,
      })
    }
  })

  test("o aviso de pagamento aprovado fica 8 s na tela, só no pagamento online", () => {
    expect(situacaoDoPedido(pedido(), depois(14)).pagamentoAcabouDeConfirmar).toBe(true)
    expect(situacaoDoPedido(pedido(), depois(21)).pagamentoAcabouDeConfirmar).toBe(true)
    expect(situacaoDoPedido(pedido(), depois(22)).pagamentoAcabouDeConfirmar).toBe(false)
    expect(
      situacaoDoPedido(pedido({ pagamento: "cartao-online" }), depois(5))
        .pagamentoAcabouDeConfirmar,
    ).toBe(true)
  })

  test("pedido sem horário começa agora", () => {
    expect(situacaoDoPedido(pedido({ criadoEm: undefined }), CRIADO)).toMatchObject({
      criadoEm: CRIADO,
      pago: false,
    })
  })
})

describe("descricaoDoTroco", () => {
  test("mostra para quanto é o troco e quanto volta", () => {
    expect(descricaoDoTroco(100, 88)).toBe("Troco para R$ 100,00 (volta R$ 12,00)")
  })

  test("sem troco informado, diz que não precisa", () => {
    expect(descricaoDoTroco(null, 88)).toBe("Sem troco")
    expect(descricaoDoTroco(undefined, 88)).toBe("Sem troco")
  })

  test("troco zero conta como sem troco", () => {
    expect(descricaoDoTroco(0, 88)).toBe("Sem troco")
  })
})

describe("com a farmácia escolhida no topo", () => {
  afterEach(() => useLojaAtual.setState(useLojaAtual.getInitialState(), true))

  test("o Pix leva o nome da drogaria e a previsão usa o tempo dela", () => {
    useLojaAtual.getState().escolher("drogaria-bem-estar")
    expect(codigoPix(pedido({ numero: 2234, total: 88 }))).toContain("5913Drogaria Bem 6009")
    const inicio = new Date(2026, 10, 13, 20, 0).getTime()
    expect(previsaoDoPedido("retirada", inicio)).toBe("20:15 – 20:15")
  })

  test("as etapas falam de farmácia, não de forno", () => {
    useLojaAtual.getState().escolher("drogaria-bem-estar")
    expect(etapasDoPedido("entrega", "farmacia").map((etapa) => etapa.texto)).toEqual([
      "A loja já viu seu pedido.",
      "A farmacêutica está conferindo e separando seus itens.",
      "O entregador está a caminho.",
      "Melhoras! Obrigado pela preferência.",
    ])
  })
})

describe("proximaMudanca", () => {
  test("no Pix sem pagar, é a hora em que o pagamento confirma", () => {
    expect(proximaMudanca(pedido(), depois(3))).toBe(depois(14))
  })

  test("depois de pago, é o começo da próxima etapa", () => {
    const dinheiro = pedido({ pagamento: "dinheiro" })
    expect(proximaMudanca(dinheiro, depois(10))).toBe(depois(16))
    expect(proximaMudanca(dinheiro, depois(20))).toBe(depois(28))
  })

  test("concluído, não muda mais", () => {
    expect(proximaMudanca(pedido({ pagamento: "dinheiro" }), depois(120))).toBeNull()
  })
})

describe("pedidosDoAparelho", () => {
  test("junta o histórico ao último pedido salvo antes de existir histórico, sem repetir", () => {
    const antigo = pedido({ numero: 1 })
    const novo = pedido({ numero: 2 })
    expect(pedidosDoAparelho([novo], antigo).map(({ numero }) => numero)).toEqual([1, 2])
    expect(pedidosDoAparelho([novo, antigo], antigo).map(({ numero }) => numero)).toEqual([2, 1])
    expect(pedidosDoAparelho([novo], null).map(({ numero }) => numero)).toEqual([2])
    expect(pedidosDoAparelho([], null)).toEqual([])
  })
})
