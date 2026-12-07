import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { useRegistroDeFiliais } from "./filiais/registro"
import { useFilialDaVitrine } from "./filial-da-vitrine"
import {
  buscarCardapio,
  cssDasLojas,
  ehLojaId,
  filialDaVitrine,
  LOJAS,
  lojaAtual,
  SCRIPT_LOJA,
  useFilial,
  useLoja,
  useLojaAtual,
} from "./loja-atual"
import { FILIAIS_DEMO } from "./mock/filiais"

beforeEach(() => {
  localStorage.clear()
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  delete document.documentElement.dataset.loja
})

afterEach(() => {
  window.history.pushState({}, "", "/")
})

describe("loja atual", () => {
  test("começa na Casa da Pizza e troca para a Drogaria Bem Estar", () => {
    expect(LOJAS.map(({ loja }) => [loja.nome, loja.segmento])).toEqual([
      ["Casa da Pizza", "pizzaria"],
      ["Drogaria Bem Estar", "farmacia"],
      ["Adega da Vila", "adega"],
      ["Açougue Sabor da Carne", "acougue"],
      ["Empório das Deusas", "salao"],
      ["Quiosque do Mineiro", "lanchonete"],
    ])
    expect(lojaAtual().nome).toBe("Casa da Pizza")
    useLojaAtual.getState().escolher("drogaria-bem-estar")
    expect(lojaAtual().nome).toBe("Drogaria Bem Estar")
    expect(lojaAtual().segmento).toBe("farmacia")
  })

  test("abre na loja guardada neste navegador; uma loja que não existe volta para a pizzaria", async () => {
    localStorage.setItem(
      "clickpedido-loja",
      JSON.stringify({ state: { id: "drogaria-bem-estar" }, version: 1 }),
    )
    await useLojaAtual.persist.rehydrate()
    expect(useLojaAtual.getState()).toMatchObject({ id: "drogaria-bem-estar", hidratada: true })

    localStorage.setItem("clickpedido-loja", JSON.stringify({ state: { id: "x" }, version: 1 }))
    await useLojaAtual.persist.rehydrate()
    expect(useLojaAtual.getState().id).toBe("casa-da-pizza")
    expect(ehLojaId("x")).toBe(false)
  })

  test("cada loja nova vem do catálogo do painel, com as cores dela", async () => {
    const quiosque = await buscarCardapio("quiosque-do-mineiro")
    expect(quiosque.flatMap((categoria) => categoria.produtos).map((p) => p.nome)).toContain(
      "Pastel de Carne",
    )
    const acougue = LOJAS.find(({ loja }) => loja.id === "acougue-sabor-da-carne")?.loja
    expect(acougue?.tema.primaria).toBe("#9F1D1D")
    expect(cssDasLojas()).toContain(':root[data-loja="emporio-das-deusas"]{')
  })

  test("o cardápio vem da loja pedida", async () => {
    const farmacia = await buscarCardapio("drogaria-bem-estar")
    expect(farmacia.map((categoria) => categoria.nome)).toContain("Antibióticos")
    const amoxicilina = farmacia
      .flatMap((categoria) => categoria.produtos)
      .find((produto) => produto.id === "amoxicilina-500")
    expect(amoxicilina?.medicamento).toMatchObject({ tarja: "vermelha-retencao" })
  })
})

describe("cores da loja", () => {
  test("a farmácia tem as cores dela, presas à marca na raiz, nos dois temas", () => {
    const css = cssDasLojas()
    expect(css).toContain(':root[data-loja="drogaria-bem-estar"]{--background:#F2F7F6;')
    expect(css).toContain("--primary:#0F766E;")
    expect(css).toContain(':root.dark[data-loja="drogaria-bem-estar"]{')
    // A pizzaria é a padrão: as cores dela já vêm do layout.
    expect(css).not.toContain('data-loja="casa-da-pizza"')
  })

  test("o script marca a loja salva antes da pintura, menos no painel", () => {
    localStorage.setItem(
      "clickpedido-loja",
      JSON.stringify({ state: { id: "drogaria-bem-estar" }, version: 1 }),
    )
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBe("drogaria-bem-estar")

    delete document.documentElement.dataset.loja
    window.history.pushState({}, "", "/admin/pedidos")
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBeUndefined()
  })
})

describe("filial na vitrine", () => {
  const nomesDosProdutos = (categorias: Awaited<ReturnType<typeof buscarCardapio>>) =>
    categorias.flatMap((categoria) => categoria.produtos.map((produto) => produto.id))

  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  })

  test("sem filial escolhida, a loja é a base", () => {
    expect(filialDaVitrine()).toBeNull()
    expect(lojaAtual().endereco).toBe("Av. da Tradição Italiana, 120, Centro")
  })

  test("a variação põe o endereço e o telefone da filial na loja", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    expect(filialDaVitrine()?.nome).toBe("Zona Sul")
    expect(lojaAtual()).toMatchObject({
      nome: "Casa da Pizza",
      id: "casa-da-pizza",
      endereco: "Rua dos Sabiás, 455, Jardim Satélite",
      telefone: "(12) 99777-1203",
    })
  })

  test("a filial de negócio próprio troca a loja inteira, mas a filial segue sendo da pizzaria", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house")
    expect(lojaAtual()).toMatchObject({
      id: "burger-house",
      nome: "Burger House",
      segmento: "lanchonete",
    })
    expect(filialDaVitrine()?.id).toBe("pizzaria-burger-house")
  })

  test("a escolha de uma loja não vale em outra", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house")
    useLojaAtual.getState().escolher("adega-da-vila")
    expect(lojaAtual().nome).toBe("Adega da Vila")
    expect(filialDaVitrine()).toBeNull()
  })

  test("useLoja e useFilial acompanham a escolha da filial", () => {
    const { result } = renderHook(() => ({ loja: useLoja(), filial: useFilial() }))
    expect(result.current.filial).toBeNull()
    expect(result.current.loja.nome).toBe("Casa da Pizza")
    act(() => useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house"))
    expect(result.current.loja.nome).toBe("Burger House")
    expect(result.current.filial?.id).toBe("pizzaria-burger-house")
  })

  test("o cardápio tira os produtos que a filial desligou", async () => {
    const zonaSul = FILIAIS_DEMO.find((filial) => filial.id === "pizzaria-zona-sul")
    const base = nomesDosProdutos(await buscarCardapio("casa-da-pizza"))
    const filtrado = nomesDosProdutos(await buscarCardapio("casa-da-pizza", zonaSul))
    expect(base).toContain("quatro-queijos")
    expect(filtrado).not.toContain("quatro-queijos")
    expect(filtrado).not.toContain("frango")
  })

  test("o cardápio da filial de negócio próprio é o do modelo dela", async () => {
    const burger = FILIAIS_DEMO.find((filial) => filial.id === "pizzaria-burger-house")
    const categorias = await buscarCardapio("casa-da-pizza", burger)
    expect(categorias.map((categoria) => categoria.nome)).toContain("Hambúrgueres")
    expect(nomesDosProdutos(categorias)).toContain("bh-x-bacon")
  })

  test("a lista de lojas de demonstração continua com seis", () => {
    expect(LOJAS).toHaveLength(6)
  })
})

describe("cores da vitrine de negócio próprio", () => {
  test("a Burger House tem as cores dela, nos dois temas", () => {
    const css = cssDasLojas()
    expect(css).toContain(':root[data-loja="burger-house"]{--background:#FBF6EC;')
    expect(css).toContain(':root.dark[data-loja="burger-house"]{')
  })

  test("o script marca a vitrine da filial própria escolhida, mesmo na loja padrão", () => {
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-burger-house" } }, version: 1 }),
    )
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBe("burger-house")
  })

  test("a escolha vale só para a loja dela", () => {
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-burger-house" } }, version: 1 }),
    )
    localStorage.setItem(
      "clickpedido-loja",
      JSON.stringify({ state: { id: "drogaria-bem-estar" }, version: 1 }),
    )
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBe("drogaria-bem-estar")
  })

  test("filial de variação não muda a marca da raiz", () => {
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-zona-sul" } }, version: 1 }),
    )
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBeUndefined()
  })

  test("filial própria criada no painel também vale, pelo registro salvo", () => {
    localStorage.setItem(
      "clickpedido-admin-filiais",
      JSON.stringify({
        state: {
          filiais: [
            { id: "nova-burger", lojaId: "pizzaria", modo: "proprio", modelo: "hamburgueria" },
          ],
        },
        version: 1,
      }),
    )
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "nova-burger" } }, version: 1 }),
    )
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBe("burger-house")
  })

  test("no painel, a filial própria não muda as cores", () => {
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-burger-house" } }, version: 1 }),
    )
    window.history.pushState({}, "", "/admin/pedidos")
    new Function(SCRIPT_LOJA)()
    expect(document.documentElement.dataset.loja).toBeUndefined()
  })

  test("armazenamento estragado não quebra o script", () => {
    localStorage.setItem("clickpedido-filial", "{nao-e-json")
    expect(() => new Function(SCRIPT_LOJA)()).not.toThrow()
    expect(document.documentElement.dataset.loja).toBeUndefined()
  })
})
