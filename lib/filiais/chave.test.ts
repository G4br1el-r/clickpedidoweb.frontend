import { describe, expect, it } from "vitest"
import { chaveDaBase, ehMatriz, posicaoDaFilial } from "./chave"
import { filialDeTeste } from "./filial-de-teste"

const CENTRO = filialDeTeste("centro", { ordem: 1 })
const ZONA_SUL = filialDeTeste("zona-sul", { ordem: 2 })
const BURGER = filialDeTeste("burger", { ordem: 3 })
const DA_LOJA = [BURGER, CENTRO, ZONA_SUL]

describe("posicaoDaFilial", () => {
  it("conta pela ordem do cadastro, a partir de zero", () => {
    expect(posicaoDaFilial(CENTRO, DA_LOJA)).toBe(0)
    expect(posicaoDaFilial(ZONA_SUL, DA_LOJA)).toBe(1)
    expect(posicaoDaFilial(BURGER, DA_LOJA)).toBe(2)
  })

  it("filial fora da lista conta como matriz", () => {
    expect(posicaoDaFilial(filialDeTeste("nova", { ordem: 9 }), [])).toBe(0)
  })
})

describe("ehMatriz", () => {
  it("só a primeira da loja é matriz", () => {
    expect(ehMatriz(CENTRO, DA_LOJA)).toBe(true)
    expect(ehMatriz(ZONA_SUL, DA_LOJA)).toBe(false)
  })
})

describe("chaveDaBase", () => {
  it("a matriz usa a chave da loja, a mesma de antes das filiais", () => {
    expect(chaveDaBase(CENTRO, DA_LOJA)).toBe("pizzaria")
  })

  it("as demais usam o id da própria filial", () => {
    expect(chaveDaBase(ZONA_SUL, DA_LOJA)).toBe("zona-sul")
  })
})
