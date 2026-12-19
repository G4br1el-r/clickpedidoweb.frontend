import { describe, expect, test } from "vitest"
import {
  contarItensDasPaginas,
  cortarEmPaginas,
  cortesUniformes,
  escalaParaCaber,
  fatiaPorCortes,
  maisAntigoPrimeiro,
  paginar,
  prontoAindaNaTela,
  segundosParaSair,
  totalDePaginas,
} from "./exibicao"

describe("maisAntigoPrimeiro", () => {
  test("ordena pela chegada, do mais antigo ao mais novo, sem mexer na lista de entrada", () => {
    const entrada = [
      { n: 3, t: 300 },
      { n: 1, t: 100 },
      { n: 2, t: 200 },
    ]

    expect(maisAntigoPrimeiro(entrada, (item) => item.t).map((item) => item.n)).toEqual([1, 2, 3])
    expect(entrada.map((item) => item.n)).toEqual([3, 1, 2])
  })
})

describe("paginar", () => {
  const dez = Array.from({ length: 10 }, (_, indice) => indice + 1)

  test("a primeira página traz os mais antigos e diz quantas páginas existem", () => {
    expect(paginar(dez, 5, 0)).toEqual({ itens: [1, 2, 3, 4, 5], pagina: 0, total: 2 })
  })

  test("a segunda página traz o resto", () => {
    expect(paginar(dez, 5, 1)).toEqual({ itens: [6, 7, 8, 9, 10], pagina: 1, total: 2 })
  })

  test("quando um pedido sai, o mais antigo da página seguinte sobe para a primeira", () => {
    const semOPrimeiro = dez.slice(1)

    expect(paginar(semOPrimeiro, 5, 0).itens).toEqual([2, 3, 4, 5, 6])
  })

  test("se a última página esvazia, volta para a última que existe", () => {
    const seis = dez.slice(0, 6)
    const pagina = paginar(seis, 5, 1)
    expect(pagina.itens).toEqual([6])

    const cinco = dez.slice(0, 5)
    expect(paginar(cinco, 5, 1)).toEqual({ itens: [1, 2, 3, 4, 5], pagina: 0, total: 1 })
  })

  test("lista vazia tem uma página vazia", () => {
    expect(paginar([], 5, 0)).toEqual({ itens: [], pagina: 0, total: 1 })
  })

  test("nunca divide por zero: no mínimo um item por página", () => {
    expect(paginar([1, 2], 0, 0).itens).toEqual([1])
  })
})

describe("cortarEmPaginas", () => {
  test("enche cada página até a altura disponível, contando cabeçalho e espaço entre cards", () => {
    expect(cortarEmPaginas([100, 100, 100, 100, 100], 350, 30, 10)).toEqual([3, 2])
  })

  test("um card grande não divide a página com um menor que estoura a altura", () => {
    expect(cortarEmPaginas([300, 80], 400, 30, 10)).toEqual([1, 1])
  })

  test("um card maior que a tela ainda ocupa uma página sozinho", () => {
    expect(cortarEmPaginas([900, 50], 400, 30, 10)).toEqual([1, 1])
  })

  test("cada página pode ter uma quantidade diferente de cards", () => {
    expect(cortarEmPaginas([200, 200, 50, 50, 50, 50], 460, 30, 10)).toEqual([2, 4])
  })

  test("sem cards, sem páginas", () => {
    expect(cortarEmPaginas([], 400, 30, 10)).toEqual([])
  })
})

describe("contarItensDasPaginas", () => {
  test("converte páginas medidas em linhas na quantidade de cards de cada página", () => {
    expect(contarItensDasPaginas([2, 1], [3, 3, 2])).toEqual([6, 2])
    expect(contarItensDasPaginas([1], [4])).toEqual([4])
    expect(contarItensDasPaginas([], [])).toEqual([])
  })
})

describe("cortesUniformes", () => {
  test("divide em páginas do mesmo tamanho", () => {
    expect(cortesUniformes(5, 2)).toEqual([2, 2, 1])
    expect(cortesUniformes(0, 2)).toEqual([])
    expect(cortesUniformes(2, 0)).toEqual([1, 1])
  })
})

describe("fatiaPorCortes e totalDePaginas", () => {
  const itens = [1, 2, 3, 4, 5]

  test("cada página pega a sua quantidade, e a coluna que acabou fica vazia", () => {
    expect(fatiaPorCortes(itens, [3, 2], 0)).toEqual([1, 2, 3])
    expect(fatiaPorCortes(itens, [3, 2], 1)).toEqual([4, 5])
    expect(fatiaPorCortes(itens, [3, 2], 2)).toEqual([])
  })

  test("o total é o da coluna com mais páginas", () => {
    expect(totalDePaginas([[3, 2], [1], []])).toBe(2)
    expect(totalDePaginas([])).toBe(1)
  })
})

describe("escalaParaCaber", () => {
  test("o que cabe fica no tamanho normal", () => {
    expect(escalaParaCaber(800, 600)).toBe(1)
  })

  test("o que passa encolhe na proporção, sem passar do mínimo", () => {
    expect(escalaParaCaber(500, 1000)).toBe(0.5)
    expect(escalaParaCaber(100, 1000)).toBe(0.4)
  })

  test("sem medida ainda, tamanho normal", () => {
    expect(escalaParaCaber(0, 0)).toBe(1)
  })
})

describe("prontos saem da tela depois do tempo", () => {
  const pronto = "2026-11-13T20:00:00.000Z"
  const apos = (segundos: number) => new Date(Date.parse(pronto) + segundos * 1000)

  test("fica enquanto não passou o tempo", () => {
    expect(prontoAindaNaTela(pronto, apos(89), 90)).toBe(true)
  })

  test("sai quando completa o tempo", () => {
    expect(prontoAindaNaTela(pronto, apos(90), 90)).toBe(false)
  })

  test("com a opção 'nunca', o pronto não sai", () => {
    expect(prontoAindaNaTela(pronto, apos(100_000), 0)).toBe(true)
  })

  test("conta os segundos que faltam", () => {
    expect(segundosParaSair(pronto, apos(30), 90)).toBe(60)
    expect(segundosParaSair(pronto, apos(200), 90)).toBe(0)
  })
})
