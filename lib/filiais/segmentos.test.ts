import { describe, expect, it } from "vitest"
import { escopoDe } from "./escopo"
import { filialDeTeste } from "./filial-de-teste"
import { filiaisDaLoja, segmentoEfetivo, segmentosEmEscopo } from "./segmentos"

const CENTRO = filialDeTeste("centro")
const ZONA_SUL = filialDeTeste("zona-sul", { ordem: 2 })
const BURGER = filialDeTeste("burger", { ordem: 3, modo: "proprio", segmento: "lanchonete" })
const DROGARIA = filialDeTeste("drogaria", { lojaId: "farmacia", segmento: "farmacia" })

describe("filiaisDaLoja", () => {
  it("devolve só as filiais da loja pedida, na ordem do cadastro", () => {
    const filiais = filiaisDaLoja([BURGER, DROGARIA, ZONA_SUL, CENTRO], "pizzaria")

    expect(filiais.map((filial) => filial.id)).toEqual(["centro", "zona-sul", "burger"])
  })

  it("loja sem filiais cadastradas devolve lista vazia", () => {
    expect(filiaisDaLoja([CENTRO], "adega")).toEqual([])
  })
})

describe("segmentosEmEscopo", () => {
  it("lista cada segmento uma vez, na ordem das filiais", () => {
    const escopo = escopoDe("todas", [CENTRO, ZONA_SUL, BURGER])

    expect(segmentosEmEscopo(escopo)).toEqual(["pizzaria", "lanchonete"])
  })

  it("com filial escolhida, é só o segmento dela", () => {
    const escopo = escopoDe("burger", [CENTRO, ZONA_SUL, BURGER])

    expect(segmentosEmEscopo(escopo)).toEqual(["lanchonete"])
  })
})

describe("segmentoEfetivo", () => {
  it("com filial escolhida, usa o segmento dela", () => {
    const escopo = escopoDe("burger", [CENTRO, BURGER])

    expect(segmentoEfetivo(escopo, "pizzaria")).toBe("lanchonete")
  })

  it("consolidado, usa o segmento da loja", () => {
    const escopo = escopoDe("todas", [CENTRO, BURGER])

    expect(segmentoEfetivo(escopo, "pizzaria")).toBe("pizzaria")
  })

  it("com uma filial só, usa o segmento dela", () => {
    const escopo = escopoDe("todas", [BURGER])

    expect(segmentoEfetivo(escopo, "pizzaria")).toBe("lanchonete")
  })
})
