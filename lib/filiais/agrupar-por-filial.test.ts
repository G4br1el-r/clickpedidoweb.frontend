import { describe, expect, it } from "vitest"
import { agruparPorFilial } from "./agrupar-por-filial"
import { filialDeTeste } from "./filial-de-teste"

const centro = filialDeTeste("centro", { nome: "Centro", ordem: 1 })
const zonaSul = filialDeTeste("zona-sul", { nome: "Zona Sul", ordem: 2 })
const burger = filialDeTeste("burger", { nome: "Burger House", ordem: 3 })

describe("agruparPorFilial", () => {
  it("agrupa os itens por filial na ordem das filiais, mantendo a ordem dos itens", () => {
    const itens = [
      { id: "a", filialId: "zona-sul" },
      { id: "b", filialId: "centro" },
      { id: "c", filialId: "zona-sul" },
    ]
    const grupos = agruparPorFilial(itens, [centro, zonaSul, burger])
    expect(grupos.map((grupo) => grupo.filial.nome)).toEqual(["Centro", "Zona Sul"])
    expect(grupos[0].itens.map((item) => item.id)).toEqual(["b"])
    expect(grupos[1].itens.map((item) => item.id)).toEqual(["a", "c"])
  })

  it("deixa de fora a filial sem itens", () => {
    const grupos = agruparPorFilial([{ id: "a", filialId: "burger" }], [centro, zonaSul, burger])
    expect(grupos.map((grupo) => grupo.filial.id)).toEqual(["burger"])
  })

  it("sem itens, não há grupos", () => {
    expect(agruparPorFilial([], [centro])).toEqual([])
  })

  it("item sem filial não entra em nenhum grupo", () => {
    const semFilialNenhuma: { id: string; filialId?: string }[] = [{ id: "a" }]
    expect(agruparPorFilial(semFilialNenhuma, [centro])).toEqual([])
  })
})
