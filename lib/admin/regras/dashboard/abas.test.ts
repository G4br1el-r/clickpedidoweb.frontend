import { describe, expect, test } from "vitest"
import { ABAS_DO_DASHBOARD, type AbaId, abaDaTecla, abaEscolhida, abasDo } from "./abas"

const titulos = (segmento: Parameters<typeof abasDo>[0]) =>
  abasDo(segmento).map((aba) => aba.titulo)

describe("abasDo", () => {
  test("com entrega, a aba Entrega vem antes do Financeiro; sem aba do segmento na pizzaria", () => {
    expect(titulos("pizzaria")).toEqual([
      "Resumo",
      "Vendas",
      "Produtos",
      "Clientes",
      "Operação",
      "Entrega",
      "Financeiro",
    ])
    expect(titulos("adega")).toEqual(titulos("pizzaria"))
    expect(titulos("lanchonete")).toEqual(titulos("pizzaria"))
  })

  test("a aba do segmento fica no fim: Agenda no salão (sem Entrega), Pesagem e Farmácia", () => {
    expect(abasDo("salao").map((aba) => aba.id)).toEqual([
      "resumo",
      "vendas",
      "produtos",
      "clientes",
      "operacao",
      "financeiro",
      "agenda",
    ])
    expect(titulos("acougue").slice(-3)).toEqual(["Entrega", "Financeiro", "Pesagem"])
    expect(titulos("farmacia").slice(-3)).toEqual(["Entrega", "Financeiro", "Farmácia"])
  })
})

describe("abaEscolhida", () => {
  test("a aba da URL vale quando o segmento tem ela", () => {
    expect(abaEscolhida("vendas", "farmacia")).toBe("vendas")
    expect(abaEscolhida("pesagem", "acougue")).toBe("pesagem")
  })

  test("sem aba, ou com uma aba que não existe no segmento, abre o Resumo", () => {
    expect(abaEscolhida(null, "adega")).toBe("resumo")
    expect(abaEscolhida("clientes-vip", "adega")).toBe("resumo")
    expect(abaEscolhida("entrega", "salao")).toBe("resumo")
    expect(abaEscolhida("agenda", "pizzaria")).toBe("resumo")
  })
})

describe("abasDo com várias filiais", () => {
  const consolidado = (segmentos: Parameters<typeof abasDo>[0][]) => ({
    consolidado: true,
    segmentos,
  })
  const ids = (segmento: Parameters<typeof abasDo>[0], contexto?: Parameters<typeof abasDo>[1]) =>
    abasDo(segmento, contexto).map((aba) => aba.id)

  test("consolidado, só as abas que valem para toda filial, mais Entrega se alguma entrega", () => {
    expect(ids("pizzaria", consolidado(["pizzaria", "lanchonete"]))).toEqual([
      "resumo",
      "vendas",
      "produtos",
      "clientes",
      "operacao",
      "entrega",
      "financeiro",
    ])
  })

  test("consolidado, as abas do segmento (Agenda, Farmácia, Pesagem) não aparecem", () => {
    expect(ids("salao", consolidado(["salao"]))).not.toContain("agenda")
    expect(ids("acougue", consolidado(["acougue"]))).not.toContain("pesagem")
    expect(ids("farmacia", consolidado(["farmacia"]))).not.toContain("farmacia")
  })

  test("consolidado, sem filial que entregue, a aba Entrega some", () => {
    expect(ids("salao", consolidado(["salao"]))).not.toContain("entrega")
  })

  test("com uma filial escolhida, vale o segmento dela como sempre", () => {
    expect(ids("acougue", { consolidado: false, segmentos: ["acougue"] })).toEqual(ids("acougue"))
  })

  test("a aba pedida que o consolidado não tem abre o Resumo", () => {
    expect(abaEscolhida("agenda", "salao", consolidado(["salao"]))).toBe("resumo")
    expect(abaEscolhida("vendas", "salao", consolidado(["salao"]))).toBe("vendas")
  })
})

describe("ABAS_DO_DASHBOARD", () => {
  test("lista todas as abas que existem, com o título de cada uma", () => {
    expect(ABAS_DO_DASHBOARD.map((aba) => [aba.id, aba.titulo])).toEqual([
      ["resumo", "Resumo"],
      ["vendas", "Vendas"],
      ["produtos", "Produtos"],
      ["clientes", "Clientes"],
      ["operacao", "Operação"],
      ["entrega", "Entrega"],
      ["financeiro", "Financeiro"],
      ["agenda", "Agenda"],
      ["farmacia", "Farmácia"],
      ["pesagem", "Pesagem"],
    ])
  })
})

describe("abas com permissão", () => {
  const so =
    (...ids: AbaId[]) =>
    (id: AbaId) =>
      ids.includes(id)
  test("só aparecem as abas que o usuário pode ver", () => {
    const abas = abasDo("pizzaria", {
      consolidado: false,
      segmentos: ["pizzaria"],
      permitida: so("resumo", "vendas"),
    })

    expect(abas.map((aba) => aba.id)).toEqual(["resumo", "vendas"])
  })

  test("a aba da URL que o usuário não vê cai na primeira que ele vê", () => {
    const aberta = abaEscolhida("financeiro", "pizzaria", {
      consolidado: false,
      segmentos: ["pizzaria"],
      permitida: so("vendas", "clientes"),
    })

    expect(aberta).toBe("vendas")
  })

  test("a aba permitida da URL abre normalmente", () => {
    const aberta = abaEscolhida("clientes", "pizzaria", {
      consolidado: false,
      segmentos: ["pizzaria"],
      permitida: so("vendas", "clientes"),
    })

    expect(aberta).toBe("clientes")
  })

  test("sem nenhuma aba permitida, o Resumo continua sendo o fallback", () => {
    expect(
      abaEscolhida(null, "pizzaria", {
        consolidado: false,
        segmentos: ["pizzaria"],
        permitida: so(),
      }),
    ).toBe("resumo")
  })

  test("a permissão também vale no consolidado", () => {
    const abas = abasDo("pizzaria", {
      consolidado: true,
      segmentos: ["pizzaria"],
      permitida: so("resumo", "entrega"),
    })

    expect(abas.map((aba) => aba.id)).toEqual(["resumo", "entrega"])
  })
})

describe("abaDaTecla", () => {
  const abas = abasDo("pizzaria")

  test("de 1 até o número de abas, escolhe a aba da posição", () => {
    expect(abaDaTecla("1", abas)).toBe("resumo")
    expect(abaDaTecla("7", abas)).toBe("financeiro")
  })

  test("número além das abas, zero e outras teclas não escolhem nada", () => {
    expect(abaDaTecla("8", abas)).toBeNull()
    expect(abaDaTecla("0", abas)).toBeNull()
    expect(abaDaTecla("a", abas)).toBeNull()
    expect(abaDaTecla("10", abas)).toBeNull()
  })
})
