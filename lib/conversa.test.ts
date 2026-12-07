import { describe, expect, test } from "vitest"
import {
  horaDaMensagem,
  mensagensDaConversa,
  mensagensDaLoja,
  RESPOSTAS_RAPIDAS,
  respostaRapida,
  rodapeDaConversa,
  roteiroDaConversa,
  tempoDigitando,
} from "./conversa"
import { casaDaPizza } from "./mock/casa-da-pizza"
import { situacaoDoPedido } from "./pedido"
import type { Pedido } from "./sacola"
import type { Loja } from "./tipos"

const loja = casaDaPizza as Loja

const pedido: Pedido = {
  numero: 4821,
  itens: [],
  subtotal: 73,
  taxaEntrega: 6,
  total: 79,
  tipo: "entrega",
}

describe("horaDaMensagem", () => {
  const as1942 = new Date("2026-11-14T19:42:00-03:00").getTime()

  test("escreve a hora do pedido no fuso da loja, como no WhatsApp", () => {
    expect(horaDaMensagem(as1942)).toBe("19:42")
  })

  test("a resposta da loja chega minutos depois, virando a hora quando precisa", () => {
    expect(horaDaMensagem(as1942, 1)).toBe("19:43")
    expect(horaDaMensagem(as1942, 18)).toBe("20:00")
  })

  test("pedido salvo antes do checkout, sem data, fica sem horário", () => {
    expect(horaDaMensagem(undefined)).toBeUndefined()
  })
})

describe("roteiroDaConversa", () => {
  test("a loja lê, digita e responde uma mensagem por vez, digitando mais o texto mais longo", () => {
    expect(roteiroDaConversa(["a".repeat(50), "b".repeat(10), "c".repeat(100)])).toEqual([
      { em: 0, lida: false, visiveis: 0, digitando: false },
      { em: 500, lida: true, visiveis: 0, digitando: false },
      { em: 800, lida: true, visiveis: 0, digitando: true },
      { em: 1700, lida: true, visiveis: 1, digitando: false },
      { em: 2100, lida: true, visiveis: 1, digitando: true },
      { em: 2800, lida: true, visiveis: 2, digitando: false },
      { em: 3200, lida: true, visiveis: 2, digitando: true },
      { em: 4600, lida: true, visiveis: 3, digitando: false },
    ])
  })

  test("sem mensagens, só marca o pedido como lido", () => {
    expect(roteiroDaConversa([])).toEqual([
      { em: 0, lida: false, visiveis: 0, digitando: false },
      { em: 500, lida: true, visiveis: 0, digitando: false },
    ])
  })
})

describe("mensagensDaLoja", () => {
  test("na entrega, confirma o número, conta o preparo do ofício e dá a previsão", () => {
    expect(mensagensDaLoja(pedido, loja)).toEqual([
      "Recebemos seu pedido nº 4821. Obrigado por escolher a Casa da Pizza!",
      "Sua pizza já está indo para o forno a lenha.",
      "A previsão de entrega é de 35–50 min. Avisamos por aqui quando sair.",
    ])
  })

  test("na retirada, diz quando fica pronto", () => {
    expect(mensagensDaLoja({ ...pedido, tipo: "retirada" }, loja)[2]).toBe(
      "Fica pronto em 20–30 min. Avisamos por aqui quando puder buscar.",
    )
  })
})

describe("mensagensDaLoja por segmento", () => {
  const salao = { ...loja, segmento: "salao" } as Loja
  const farmacia = { ...loja, segmento: "farmacia" } as Loja
  const acougue = { ...loja, segmento: "acougue" } as Loja

  test("no salão, confirma o horário marcado no lugar da previsão", () => {
    const marcado: Pedido = {
      ...pedido,
      tipo: "retirada",
      criadoEm: new Date("2026-11-14T19:42:00-03:00").getTime(),
      agendamento: { inicio: "2026-11-15T15:00:00-03:00", duracaoMin: 60 },
    }
    expect(mensagensDaLoja(marcado, salao)[2]).toBe(
      "Seu horário está marcado para amanhã às 15:00. Te esperamos!",
    )
  })

  test("na farmácia, confirma a receita e lembra da via original", () => {
    const comReceita: Pedido = { ...pedido, receita: { arquivo: "receita.jpg", retida: true } }
    expect(mensagensDaLoja(comReceita, farmacia)[2]).toBe(
      "Recebemos sua receita. Tenha a via original em mãos para o entregador.",
    )
  })

  test("no açougue, avisa que o peso final pode variar", () => {
    expect(mensagensDaLoja(pedido, acougue)[2]).toBe(
      "O peso final pode variar um pouco: o valor é ajustado na pesagem.",
    )
  })
})

describe("mensagensDaConversa", () => {
  const CRIADO = new Date("2026-11-14T19:42:00-03:00").getTime()
  const depois = (segundos: number) => CRIADO + segundos * 1000
  const base: Pedido = { ...pedido, criadoEm: CRIADO, pagamento: "dinheiro" }
  const ids = (dados: Pedido, segundos: number) =>
    mensagensDaConversa(dados, loja, depois(segundos)).map(({ id }) => id)

  test("ao abrir, a loja confirma, conta o preparo e dá a previsão com o link para acompanhar", () => {
    const mensagens = mensagensDaConversa(base, loja, depois(1))
    expect(mensagens.map(({ id }) => id)).toEqual(["recebido", "preparo", "previsao"])
    expect(mensagens.map(({ hora }) => hora)).toEqual(["19:42", "19:43", "19:43"])
    expect(mensagens[2].acao).toBe("acompanhar")
  })

  test("a conversa cresce a cada etapa: saiu para entrega e entregue", () => {
    expect(ids(base, 10)).toEqual(["recebido", "preparo", "previsao"])
    const saiu = mensagensDaConversa(base, loja, depois(16))
    expect(saiu.map(({ id }) => id)).toEqual(["recebido", "preparo", "previsao", "saiu"])
    expect(saiu[3]).toMatchObject({
      texto: "Saiu para entrega! Chega em ~20 min.",
      hora: "20:05",
      acao: "acompanhar",
    })
    const fim = mensagensDaConversa(base, loja, depois(28))
    expect(fim[4]).toMatchObject({
      id: "entregue",
      texto: "Pedido entregue. Bom apetite!",
      hora: "20:24",
    })
  })

  test("na retirada, avisa que está pronto para buscar", () => {
    const retirada: Pedido = { ...base, tipo: "retirada" }
    expect(mensagensDaConversa(retirada, loja, depois(16))[3].texto).toBe(
      "Seu pedido está pronto! Pode vir buscar no balcão.",
    )
  })

  test("no Pix sem pagar, manda o copia e cola e espera o pagamento", () => {
    const comPix: Pedido = { ...base, pagamento: "pix" }
    const mensagens = mensagensDaConversa(comPix, loja, depois(3))
    expect(mensagens.map(({ id }) => id)).toEqual(["recebido", "pix"])
    expect(mensagens[1].acao).toBe("pix")
    expect(mensagens[1].codigo).toContain("demo-clickpedido-4821")
  })

  test("pago o Pix, confirma o pagamento e segue o preparo", () => {
    const comPix: Pedido = { ...base, pagamento: "pix" }
    expect(ids(comPix, 14)).toEqual(["recebido", "pix", "pago", "preparo", "previsao"])
    expect(mensagensDaConversa(comPix, loja, depois(14))[2].texto).toBe(
      "Pagamento confirmado! Já começamos o seu pedido.",
    )
  })

  test("no salão com horário marcado, o atendimento começa e termina", () => {
    const salao = { ...loja, segmento: "salao" } as Loja
    const marcado: Pedido = {
      ...base,
      tipo: "retirada",
      agendamento: { inicio: "2026-11-15T15:00:00-03:00", duracaoMin: 60 },
    }
    const textos = mensagensDaConversa(marcado, salao, depois(28)).map(({ texto }) => texto)
    expect(textos.slice(-2)).toEqual([
      "Seu atendimento começou. Qualquer coisa, é só chamar por aqui.",
      "Atendimento concluído. Volte sempre!",
    ])
  })
})

describe("respostas rápidas", () => {
  const CRIADO = new Date("2026-11-14T19:42:00-03:00").getTime()
  const depois = (segundos: number) => CRIADO + segundos * 1000
  const base: Pedido = { ...pedido, criadoEm: CRIADO, pagamento: "dinheiro" }

  test("oferece perguntas prontas", () => {
    expect(RESPOSTAS_RAPIDAS.map(({ rotulo }) => rotulo)).toEqual([
      "Onde está meu pedido?",
      "Quero mudar o endereço",
    ])
  })

  test("onde está o pedido: diz a etapa e a previsão ao vivo", () => {
    expect(respostaRapida("onde", base, loja, depois(16))).toBe(
      'Seu pedido está em "Saiu para entrega". Chega em ~20 min.',
    )
  })

  test("mudar o endereço: antes de sair a loja atualiza; depois, não dá mais", () => {
    expect(respostaRapida("endereco", base, loja, depois(10))).toBe(
      "Claro! Mande o novo endereço por aqui que atualizamos antes de sair.",
    )
    expect(respostaRapida("endereco", base, loja, depois(20))).toBe(
      "O pedido já saiu, então não dá mais para mudar o endereço. Se precisar, ligue: (12) 99888-7766.",
    )
  })

  test("na retirada não existe endereço", () => {
    expect(respostaRapida("endereco", { ...base, tipo: "retirada" }, loja, depois(10))).toBe(
      "Seu pedido é para retirar no balcão, então não há endereço de entrega.",
    )
  })
})

describe("rodapeDaConversa", () => {
  const base: Pedido = { ...pedido, criadoEm: 0, pagamento: "dinheiro" }
  const SEGUNDOS = 1000

  test("em andamento, leva ao acompanhamento", () => {
    expect(rodapeDaConversa(situacaoDoPedido(base, 10 * SEGUNDOS))).toEqual({
      rotulo: "Acompanhar pedido",
      href: "/pedido",
    })
  })

  test("concluído, leva a um novo pedido", () => {
    expect(rodapeDaConversa(situacaoDoPedido(base, 60 * SEGUNDOS))).toEqual({
      rotulo: "Fazer novo pedido",
      href: "/",
    })
  })
})

describe("tempoDigitando", () => {
  test("cresce com o texto, dentro de um mínimo e um máximo", () => {
    expect(tempoDigitando("a".repeat(10))).toBe(700)
    expect(tempoDigitando("a".repeat(50))).toBe(900)
    expect(tempoDigitando("a".repeat(200))).toBe(1400)
  })
})
