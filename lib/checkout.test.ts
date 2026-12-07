import { afterEach, describe, expect, test, vi } from "vitest"
import {
  acharBairro,
  aplicarRascunho,
  avisoDaReceita,
  buscarCep,
  contarCamposComErro,
  contarErrosDoPasso,
  type DadosCheckout,
  dadosDoPedido,
  dadosParaLembrar,
  entregaPendente,
  esquemaCheckout,
  formasDePagamento,
  gravarObservacaoNoRascunho,
  lerRascunho,
  limparRascunho,
  montarEndereco,
  parametroDoPasso,
  passoDoParametro,
  primeiroPassoComErro,
  rotuloDaRetirada,
  salvarRascunho,
  somenteDigitos,
  sugestoesDeTroco,
  taxaDaEntrega,
  taxaDoBairro,
  textoDoTotal,
  totalEhEstimado,
  valoresIniciais,
} from "./checkout"
import { useLojaAtual } from "./loja-atual"

const CPF_VALIDO = "529.982.247-25"

function pedido(mudancas: Partial<DadosCheckout> = {}): DadosCheckout {
  return {
    nome: "Ana",
    whatsapp: "(12) 99876-5432",
    tipo: "entrega",
    cep: "12245-000",
    rua: "Rua das Flores",
    numero: "120",
    complemento: "",
    bairro: "Jardim Aquarius",
    cidade: "São José dos Campos",
    uf: "SP",
    referencia: "",
    pagamento: "pix",
    cpf: CPF_VALIDO,
    troco: null,
    observacao: "",
    agendamento: "",
    total: 50,
    ...mudancas,
  }
}

function errosDe(dados: DadosCheckout): Record<string, string> {
  const resultado = esquemaCheckout.safeParse(dados)
  if (resultado.success) return {}
  return Object.fromEntries(
    resultado.error.issues.map((erro) => [erro.path.join("."), erro.message]),
  )
}

describe("esquemaCheckout", () => {
  test("aceita um pedido de entrega completo pago no Pix", () => {
    expect(esquemaCheckout.safeParse(pedido()).success).toBe(true)
  })

  describe("dados da pessoa", () => {
    test("pede nome com pelo menos 2 letras, sem contar espaços nas pontas", () => {
      expect(errosDe(pedido({ nome: " a " }))).toEqual({ nome: "Diga como podemos te chamar" })
      expect(errosDe(pedido({ nome: " Al " }))).toEqual({})
    })

    test("pede WhatsApp com DDD: exatamente 11 dígitos, ignorando a máscara", () => {
      expect(errosDe(pedido({ whatsapp: "(12) 9876-5432" }))).toEqual({
        whatsapp: "Confira o número com DDD",
      })
      expect(errosDe(pedido({ whatsapp: "12998765432" }))).toEqual({})
      expect(errosDe(pedido({ whatsapp: "+55 12 99876-5432" }))).toEqual({
        whatsapp: "Confira o número com DDD",
      })
    })
  })

  describe("endereço", () => {
    test("na entrega, confere CEP, rua, número e bairro", () => {
      expect(errosDe(pedido({ cep: "12245-00", rua: "  ", numero: "", bairro: "Moema" }))).toEqual({
        cep: "Digite os 8 números do CEP",
        rua: "Informe a rua",
        numero: "Informe o número",
        bairro: "Escolha um bairro da lista",
      })
    })

    test("o bairro precisa ser escrito igual ao da lista, com acento", () => {
      expect(errosDe(pedido({ bairro: "Jardim Satelite" }))).toEqual({
        bairro: "Escolha um bairro da lista",
      })
      expect(errosDe(pedido({ bairro: "Jardim Satélite" }))).toEqual({})
    })

    test("na retirada, não pede endereço", () => {
      expect(
        errosDe(pedido({ tipo: "retirada", cep: "", rua: "", numero: "", bairro: "" })),
      ).toEqual({})
    })
  })

  describe("pagamento", () => {
    test("no Pix, exige CPF válido", () => {
      expect(errosDe(pedido({ cpf: "111.111.111-11" }))).toEqual({ cpf: "Confira o CPF" })
      expect(errosDe(pedido({ cpf: "" }))).toEqual({ cpf: "Confira o CPF" })
    })

    test("fora do Pix, não confere o CPF", () => {
      expect(errosDe(pedido({ pagamento: "cartao-online", cpf: "" }))).toEqual({})
      expect(errosDe(pedido({ pagamento: "maquininha", cpf: "" }))).toEqual({})
    })

    test("no dinheiro, o troco precisa cobrir o total", () => {
      expect(errosDe(pedido({ pagamento: "dinheiro", cpf: "", troco: 20, total: 30 }))).toEqual({
        troco: "O troco precisa ser para R$ 30,00 ou mais",
      })
    })

    test("no dinheiro, troco igual ao total é aceito", () => {
      expect(errosDe(pedido({ pagamento: "dinheiro", cpf: "", troco: 30, total: 30 }))).toEqual({})
    })

    test("no dinheiro, sem troco é aceito", () => {
      expect(errosDe(pedido({ pagamento: "dinheiro", cpf: "", troco: null }))).toEqual({})
    })

    test("fora do dinheiro, o troco é ignorado", () => {
      expect(errosDe(pedido({ troco: 5, total: 30 }))).toEqual({})
    })
  })

  test("aceita observação de até 300 caracteres", () => {
    expect(errosDe(pedido({ observacao: "a".repeat(300) }))).toEqual({})
    expect(errosDe(pedido({ observacao: "a".repeat(301) }))).toEqual({
      observacao: "A observação ficou longa demais",
    })
  })

  test("aponta todos os erros de uma vez", () => {
    expect(
      Object.keys(errosDe(pedido({ nome: "", whatsapp: "", cep: "", cpf: "" }))).sort(),
    ).toEqual(["cep", "cpf", "nome", "whatsapp"])
  })
})

describe("somenteDigitos", () => {
  test("tira tudo o que não é número", () => {
    expect(somenteDigitos("(12) 99876-5432")).toBe("12998765432")
    expect(somenteDigitos("sem números")).toBe("")
  })
})

describe("acharBairro", () => {
  test("acha o bairro sem ligar para acento, maiúscula ou espaço nas pontas", () => {
    expect(acharBairro("jardim satelite")).toEqual({ nome: "Jardim Satélite", taxa: 9 })
    expect(acharBairro("  CENTRO ")).toEqual({ nome: "Centro", taxa: 6 })
  })

  test("devolve undefined para bairro não atendido", () => {
    expect(acharBairro("Moema")).toBeUndefined()
  })
})

describe("taxaDoBairro", () => {
  test("devolve a taxa do bairro atendido", () => {
    expect(taxaDoBairro("Jardim Aquarius")).toBe(8)
    expect(taxaDoBairro("Urbanova")).toBe(12)
  })

  test("só reconhece o nome exato da lista", () => {
    expect(taxaDoBairro("jardim aquarius")).toBeNull()
    expect(taxaDoBairro("Moema")).toBeNull()
  })
})

describe("sugestoesDeTroco", () => {
  test("sugere as 3 próximas notas acima do total", () => {
    expect(sugestoesDeTroco(73)).toEqual([100, 150, 200])
    expect(sugestoesDeTroco(15)).toEqual([20, 50, 100])
  })

  test("nota igual ao total não entra", () => {
    expect(sugestoesDeTroco(20)).toEqual([50, 100, 150])
  })

  test("sugere menos notas quando o total é alto", () => {
    expect(sugestoesDeTroco(199)).toEqual([200])
    expect(sugestoesDeTroco(200)).toEqual([])
  })
})

describe("buscarCep", () => {
  function responder(corpo: unknown, ok = true) {
    const fetch = vi.fn().mockResolvedValue({ ok, json: async () => corpo })
    vi.stubGlobal("fetch", fetch)
    return fetch
  }

  test("consulta o ViaCEP só com os dígitos e devolve o endereço", async () => {
    const fetch = responder({
      logradouro: "Avenida Cassiano Ricardo",
      bairro: "Jardim Aquarius",
      localidade: "São José dos Campos",
      uf: "SP",
    })

    await expect(buscarCep("12246-870")).resolves.toEqual({
      rua: "Avenida Cassiano Ricardo",
      bairro: "Jardim Aquarius",
      cidade: "São José dos Campos",
      uf: "SP",
    })
    expect(fetch).toHaveBeenCalledWith("https://viacep.com.br/ws/12246870/json/", {
      signal: undefined,
    })
  })

  test("repassa o sinal para poder cancelar a busca", async () => {
    const fetch = responder({})
    const sinal = new AbortController().signal

    await buscarCep("12246870", sinal)

    expect(fetch).toHaveBeenCalledWith(expect.any(String), { signal: sinal })
  })

  test("preenche com texto vazio o que o ViaCEP não mandou", async () => {
    responder({ localidade: "São José dos Campos", uf: "SP" })

    await expect(buscarCep("12200000")).resolves.toEqual({
      rua: "",
      bairro: "",
      cidade: "São José dos Campos",
      uf: "SP",
    })
  })

  test("devolve null quando o CEP não existe", async () => {
    responder({ erro: true })
    await expect(buscarCep("00000000")).resolves.toBeNull()
  })

  test("devolve null quando o serviço responde com erro", async () => {
    responder({}, false)
    await expect(buscarCep("12246870")).resolves.toBeNull()
  })
})

describe("valoresIniciais", () => {
  test("sem dados lembrados, começa em branco na entrega com Pix", () => {
    expect(valoresIniciais(null)).toEqual({
      nome: "",
      whatsapp: "",
      tipo: "entrega",
      cep: "",
      rua: "",
      numero: "",
      complemento: "",
      bairro: "",
      cidade: "",
      uf: "",
      referencia: "",
      pagamento: "pix",
      cpf: "",
      troco: null,
      observacao: "",
      agendamento: "",
      total: 0,
    })
  })

  test("reaproveita os dados lembrados, mas CPF, troco, observação e total começam do zero", () => {
    const { cpf, troco, observacao, total, ...lembrados } = pedido({
      tipo: "retirada",
      pagamento: "dinheiro",
    })

    expect(valoresIniciais(lembrados)).toEqual({
      ...lembrados,
      cpf: "",
      troco: null,
      observacao: "",
      agendamento: "",
      total: 0,
    })
  })
})

describe("montarEndereco", () => {
  test("junta rua, número e bairro", () => {
    expect(montarEndereco(pedido({ cidade: "", uf: "" }))).toBe(
      "Rua das Flores, 120 · Jardim Aquarius",
    )
  })

  test("inclui complemento, cidade com UF em maiúscula e referência, sem espaços sobrando", () => {
    expect(
      montarEndereco(
        pedido({
          rua: " Rua das Flores ",
          numero: " 120 ",
          complemento: " apto 12 ",
          cidade: " São José dos Campos ",
          uf: "sp",
          referencia: " portão azul ",
        }),
      ),
    ).toBe("Rua das Flores, 120, apto 12 · Jardim Aquarius · São José dos Campos/SP (portão azul)")
  })
})

describe("taxaDaEntrega", () => {
  test("na retirada, não há taxa", () => {
    expect(taxaDaEntrega("retirada", "")).toBe(0)
  })

  test("na entrega, é a taxa do bairro", () => {
    expect(taxaDaEntrega("entrega", "Jardim Aquarius")).toBe(8)
  })

  test("na entrega sem bairro atendido, a taxa ainda não existe", () => {
    expect(taxaDaEntrega("entrega", "")).toBeNull()
  })
})

describe("dadosDoPedido", () => {
  test("na entrega, leva a taxa, o endereço montado e os textos sem espaço nas pontas", () => {
    expect(dadosDoPedido(pedido({ nome: " Ana ", observacao: " sem cebola " }), 8)).toEqual({
      taxaEntrega: 8,
      cliente: { nome: "Ana", whatsapp: "(12) 99876-5432" },
      tipo: "entrega",
      endereco: "Rua das Flores, 120 · Jardim Aquarius · São José dos Campos/SP",
      pagamento: "pix",
      troco: null,
      observacao: "sem cebola",
    })
  })

  test("na retirada, o endereço é o da loja", () => {
    expect(dadosDoPedido(pedido({ tipo: "retirada" }), 0).endereco).toBe(
      "Av. da Tradição Italiana, 120, Centro",
    )
  })

  test("sem taxa conhecida, a taxa vai como zero", () => {
    expect(dadosDoPedido(pedido(), null).taxaEntrega).toBe(0)
  })

  test("o troco só vai no pagamento em dinheiro", () => {
    expect(dadosDoPedido(pedido({ pagamento: "dinheiro", troco: 100 }), 8).troco).toBe(100)
    expect(dadosDoPedido(pedido({ pagamento: "pix", troco: 100 }), 8).troco).toBeNull()
  })
})

describe("dadosParaLembrar", () => {
  test("guarda contato, endereço e pagamento, sem CPF, troco, observação e total", () => {
    expect(dadosParaLembrar(pedido({ nome: " Ana " }))).toEqual({
      nome: "Ana",
      whatsapp: "(12) 99876-5432",
      tipo: "entrega",
      cep: "12245-000",
      rua: "Rua das Flores",
      numero: "120",
      complemento: "",
      bairro: "Jardim Aquarius",
      cidade: "São José dos Campos",
      uf: "SP",
      referencia: "",
      pagamento: "pix",
    })
  })
})

describe("com a farmácia escolhida no topo", () => {
  afterEach(() => useLojaAtual.setState(useLojaAtual.getInitialState(), true))

  test("os bairros, as taxas e o endereço de retirada são os da drogaria", () => {
    useLojaAtual.getState().escolher("drogaria-bem-estar")
    expect(taxaDoBairro("Vila Adyana")).toBe(5)
    expect(taxaDoBairro("Vila Ema")).toBeNull()
    expect(acharBairro("vila adyana")?.nome).toBe("Vila Adyana")
    const pedido = dadosDoPedido(
      { ...valoresIniciais(null), nome: "Ana", whatsapp: "12991112233", tipo: "retirada" },
      null,
    )
    expect(pedido.endereco).toBe(
      "Avenida São João, 870 - Jardim Esplanada, São José dos Campos - SP",
    )
  })
})

describe("formasDePagamento", () => {
  afterEach(() => useLojaAtual.setState(useLojaAtual.getInitialState(), true))
  const corte = { pesoGramas: 500 }
  const pacote = {}

  test("no açougue, com corte por quilo, dá para pagar depois da pesagem", () => {
    useLojaAtual.getState().escolher("acougue-sabor-da-carne")
    expect(formasDePagamento([corte, pacote])).toEqual({
      agora: ["pix", "cartao-online"],
      depois: ["dinheiro", "maquininha", "apos-pesagem"],
    })
  })

  test("sem corte por quilo, ou numa loja que não aceita, ficam as formas de sempre", () => {
    useLojaAtual.getState().escolher("acougue-sabor-da-carne")
    expect(formasDePagamento([pacote]).depois).toEqual(["dinheiro", "maquininha"])
    useLojaAtual.getState().escolher("casa-da-pizza")
    expect(formasDePagamento([corte]).depois).toEqual(["dinheiro", "maquininha"])
  })

  test("pagar após a pesagem não pede CPF nem troco", () => {
    const dados = {
      ...valoresIniciais(null),
      nome: "Ana",
      whatsapp: "(12) 99111-2233",
      tipo: "retirada" as const,
      pagamento: "apos-pesagem" as const,
      total: 50,
    }
    expect(esquemaCheckout.safeParse(dados).success).toBe(true)
  })
})

describe("no salão", () => {
  afterEach(() => useLojaAtual.setState(useLojaAtual.getInitialState(), true))
  const dados = (agendamento: string) => ({
    ...valoresIniciais(null),
    nome: "Ana",
    whatsapp: "(12) 99111-2233",
    pagamento: "maquininha" as const,
    agendamento,
    total: 55,
  })

  test("o salão só atende no salão: o checkout já começa assim", () => {
    useLojaAtual.getState().escolher("emporio-das-deusas")
    expect(valoresIniciais(null).tipo).toBe("retirada")
  })

  test("pede o horário do atendimento", () => {
    useLojaAtual.getState().escolher("emporio-das-deusas")
    const semHorario = esquemaCheckout.safeParse(dados(""))
    expect(semHorario.success ? [] : semHorario.error.issues.map((erro) => erro.message)).toEqual([
      "Escolha o dia e o horário",
    ])
    expect(esquemaCheckout.safeParse(dados("2026-11-14T15:30:00.000Z")).success).toBe(true)
  })

  test("nas outras lojas, o horário não é pedido", () => {
    expect(esquemaCheckout.safeParse({ ...dados(""), tipo: "retirada" }).success).toBe(true)
  })
})

describe("totalEhEstimado", () => {
  test("com item vendido por peso, o total é estimado", () => {
    expect(totalEhEstimado([{ pesoGramas: 500 }, {}])).toBe(true)
  })

  test("sem item por peso, o total é exato", () => {
    expect(totalEhEstimado([{}, { pesoGramas: undefined }])).toBe(false)
  })
})

describe("textoDoTotal", () => {
  test("estimado leva o rótulo e a frase da pesagem", () => {
    expect(textoDoTotal(true)).toEqual({
      rotulo: "Total estimado",
      nota: "O valor final sai na pesagem.",
    })
  })

  test("exato é só Total, sem nota", () => {
    expect(textoDoTotal(false)).toEqual({ rotulo: "Total", nota: null })
  })
})

describe("avisoDaReceita", () => {
  test("entrega: o entregador recolhe a via", () => {
    expect(avisoDaReceita("entrega")).toBe(
      "Tenha a via original em mãos: o entregador recolhe na entrega.",
    )
  })

  test("retirada: leve a via ao balcão", () => {
    expect(avisoDaReceita("retirada")).toBe("Leve a via original da receita ao balcão.")
  })
})

describe("rotuloDaRetirada", () => {
  test("usa o nome da loja sem artigo", () => {
    expect(rotuloDaRetirada("Sabor da Carne")).toBe("Retirar em Sabor da Carne")
  })
})

describe("entregaPendente", () => {
  test("entrega sem bairro escolhido ainda não tem taxa", () => {
    expect(entregaPendente("entrega", null)).toBe(true)
  })

  test("retirada ou taxa conhecida não está pendente", () => {
    expect(entregaPendente("retirada", 0)).toBe(false)
    expect(entregaPendente("entrega", 8)).toBe(false)
  })
})

describe("contarCamposComErro", () => {
  test("conta os campos com erro", () => {
    expect(contarCamposComErro({ nome: {}, cep: {} })).toBe(2)
    expect(contarCamposComErro({})).toBe(0)
  })
})

describe("rascunho do formulário", () => {
  afterEach(() => sessionStorage.clear())

  test("salva por loja e devolve o que foi salvo", () => {
    salvarRascunho("casa-da-pizza", { nome: "Ana", whatsapp: "(12) 99876-5432" })
    expect(lerRascunho("casa-da-pizza")).toEqual({ nome: "Ana", whatsapp: "(12) 99876-5432" })
    expect(lerRascunho("adega-da-vila")).toBeNull()
  })

  test("gravar a observação da sacola preserva o que já estava no rascunho", () => {
    salvarRascunho("casa-da-pizza", { nome: "Ana" })
    gravarObservacaoNoRascunho("casa-da-pizza", "Tocar a campainha")
    expect(lerRascunho("casa-da-pizza")).toEqual({ nome: "Ana", observacao: "Tocar a campainha" })
  })

  test("gravar a observação sem rascunho cria um só com ela", () => {
    gravarObservacaoNoRascunho("casa-da-pizza", "Sem cebola")
    expect(lerRascunho("casa-da-pizza")).toEqual({ observacao: "Sem cebola" })
  })

  test("limpar apaga o rascunho", () => {
    salvarRascunho("casa-da-pizza", { nome: "Ana" })
    limparRascunho("casa-da-pizza")
    expect(lerRascunho("casa-da-pizza")).toBeNull()
  })

  test("não guarda o CPF", () => {
    salvarRascunho("casa-da-pizza", { nome: "Ana", cpf: "529.982.247-25" })
    expect(lerRascunho("casa-da-pizza")).toEqual({ nome: "Ana" })
  })

  test("ignora campos desconhecidos e valores que não são texto", () => {
    sessionStorage.setItem(
      "checkout-rascunho:casa-da-pizza",
      JSON.stringify({ nome: "Ana", total: 99, intruso: "x", numero: 7 }),
    )
    expect(lerRascunho("casa-da-pizza")).toEqual({ nome: "Ana" })
  })

  test("conteúdo corrompido vira nulo", () => {
    sessionStorage.setItem("checkout-rascunho:casa-da-pizza", "{quebrado")
    expect(lerRascunho("casa-da-pizza")).toBeNull()
  })
})

describe("passo na URL", () => {
  test("lê o índice do parâmetro, limitado ao que a pessoa alcançou", () => {
    expect(passoDoParametro("3", 3)).toBe(2)
    expect(passoDoParametro("4", 1)).toBe(1)
    expect(passoDoParametro(null, 3)).toBe(0)
    expect(passoDoParametro("abc", 3)).toBe(0)
  })

  test("o parâmetro é o número do passo começando em 1", () => {
    expect(parametroDoPasso(0)).toBe("1")
    expect(parametroDoPasso(3)).toBe("4")
  })
})

describe("primeiroPassoComErro", () => {
  test("pedido completo não tem passo com erro", () => {
    expect(primeiroPassoComErro(pedido())).toBeNull()
  })

  test("devolve o primeiro passo, na ordem, com campo inválido", () => {
    expect(primeiroPassoComErro(pedido({ cpf: "" }))).toBe("pagamento")
    expect(primeiroPassoComErro(pedido({ cpf: "", rua: "" }))).toBe("entrega")
    expect(primeiroPassoComErro(pedido({ nome: "", cpf: "" }))).toBe("dados")
  })
})

describe("aplicarRascunho", () => {
  test("o rascunho vale sobre os valores iniciais", () => {
    const base = valoresIniciais(null)
    expect(aplicarRascunho(base, { nome: "Ana", tipo: "retirada" })).toMatchObject({
      nome: "Ana",
      tipo: "retirada",
      cpf: "",
    })
  })

  test("sem rascunho, devolve os valores iniciais", () => {
    const base = valoresIniciais(null)
    expect(aplicarRascunho(base, null)).toEqual(base)
  })

  test("tipo e pagamento fora da lista são ignorados", () => {
    const base = valoresIniciais(null)
    const resultado = aplicarRascunho(base, { tipo: "voando", pagamento: "fiado" })
    expect(resultado.tipo).toBe("entrega")
    expect(resultado.pagamento).toBe("pix")
  })
})

describe("contarErrosDoPasso", () => {
  test("conta só os campos inválidos do passo pedido", () => {
    const dados = pedido({ nome: "", whatsapp: "", cpf: "" })
    expect(contarErrosDoPasso(dados, "dados")).toBe(2)
    expect(contarErrosDoPasso(dados, "pagamento")).toBe(1)
    expect(contarErrosDoPasso(dados, "entrega")).toBe(0)
  })
})
