import { describe, expect, it } from "vitest"
import { escopoDe, filialDeEscrita, filialDeLeitura, MENSAGEM_SEM_FILIAL } from "./escopo"
import { filialDeTeste } from "./filial-de-teste"

const CENTRO = filialDeTeste("centro")
const ZONA_SUL = filialDeTeste("zona-sul", { ordem: 2 })
const BURGER = filialDeTeste("burger", { ordem: 3, modo: "proprio", segmento: "lanchonete" })

describe("escopoDe", () => {
  it("com uma filial só, ela é a ativa mesmo escolhendo todas", () => {
    const escopo = escopoDe("todas", [CENTRO])

    expect(escopo.ativa).toEqual(CENTRO)
    expect(escopo.emEscopo).toEqual([CENTRO])
    expect(escopo.consolidado).toBe(false)
    expect(escopo.mostraSeletor).toBe(false)
  })

  it("com várias filiais e todas escolhidas, consolida todas", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL, BURGER])

    expect(escopo.ativa).toBeNull()
    expect(escopo.emEscopo).toEqual([CENTRO, ZONA_SUL, BURGER])
    expect(escopo.consolidado).toBe(true)
    expect(escopo.mostraSeletor).toBe(true)
  })

  it("com uma filial escolhida, só ela entra no escopo", () => {
    const escopo = escopoDe("zona-sul", [CENTRO, ZONA_SUL, BURGER])

    expect(escopo.ativa).toEqual(ZONA_SUL)
    expect(escopo.emEscopo).toEqual([ZONA_SUL])
    expect(escopo.consolidado).toBe(false)
  })

  it("escolha de filial que não existe na loja vira todas", () => {
    const escopo = escopoDe("de-outra-loja", [CENTRO, ZONA_SUL])

    expect(escopo.ativa).toBeNull()
    expect(escopo.emEscopo).toEqual([CENTRO, ZONA_SUL])
    expect(escopo.consolidado).toBe(true)
  })

  it("filial desativada fica fora do escopo e não pode ser escolhida", () => {
    const desativada = filialDeTeste("antiga", { ativa: false })
    const escopo = escopoDe("antiga", [CENTRO, ZONA_SUL, desativada])

    expect(escopo.ativa).toBeNull()
    expect(escopo.emEscopo).toEqual([CENTRO, ZONA_SUL])
  })

  it("lista as filiais na ordem do cadastro", () => {
    const escopo = escopoDe("todas", [BURGER, CENTRO, ZONA_SUL])

    expect(escopo.emEscopo.map((filial) => filial.id)).toEqual(["centro", "zona-sul", "burger"])
  })

  it("sem nenhuma filial ativa, o escopo é vazio", () => {
    const escopo = escopoDe("todas", [filialDeTeste("antiga", { ativa: false })])

    expect(escopo.ativa).toBeNull()
    expect(escopo.emEscopo).toEqual([])
    expect(escopo.consolidado).toBe(false)
    expect(escopo.mostraSeletor).toBe(false)
  })
})

describe("filialDeEscrita", () => {
  it("com uma filial ativa, grava nela", () => {
    const escopo = escopoDe("zona-sul", [CENTRO, ZONA_SUL])

    expect(filialDeEscrita(escopo)).toEqual(ZONA_SUL)
  })

  it("consolidado, grava na filial indicada", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL, BURGER])

    expect(filialDeEscrita(escopo, "burger")).toEqual(BURGER)
  })

  it("consolidado e sem filial indicada, pede para escolher uma", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL])

    expect(() => filialDeEscrita(escopo)).toThrow(MENSAGEM_SEM_FILIAL)
  })

  it("filial indicada que está fora do escopo é recusada", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL])

    expect(() => filialDeEscrita(escopo, "de-outra-loja")).toThrow(MENSAGEM_SEM_FILIAL)
  })

  it("com uma filial só na loja, grava nela sem precisar indicar", () => {
    const escopo = escopoDe("todas", [CENTRO])

    expect(filialDeEscrita(escopo)).toEqual(CENTRO)
  })
})

describe("filialDeLeitura", () => {
  it("lê da filial indicada quando ela está no escopo", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL, BURGER])

    expect(filialDeLeitura(escopo, "zona-sul")).toEqual(ZONA_SUL)
  })

  it("sem indicação, lê da filial ativa", () => {
    const escopo = escopoDe("burger", [CENTRO, ZONA_SUL, BURGER])

    expect(filialDeLeitura(escopo)).toEqual(BURGER)
  })

  it("consolidado e sem indicação, a referência é a primeira filial", () => {
    const escopo = escopoDe("todas", [ZONA_SUL, CENTRO])

    expect(filialDeLeitura(escopo)).toEqual(CENTRO)
  })

  it("indicação fora do escopo cai na regra de sem indicação", () => {
    const escopo = escopoDe("zona-sul", [CENTRO, ZONA_SUL])

    expect(filialDeLeitura(escopo, "centro")).toEqual(ZONA_SUL)
  })

  it("escopo vazio não tem filial para ler", () => {
    const escopo = escopoDe("todas", [])

    expect(filialDeLeitura(escopo)).toBeNull()
  })
})
