import { beforeEach, describe, expect, it } from "vitest"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { filialDeTeste } from "./filial-de-teste"
import { filiaisDaLojaAtual, useRegistroDeFiliais } from "./registro"

const CHAVE = "clickpedido-admin-filiais"

beforeEach(() => {
  useRegistroDeFiliais.setState(useRegistroDeFiliais.getInitialState(), true)
})

describe("registro de filiais", () => {
  it("começa com as filiais de demonstração", () => {
    expect(useRegistroDeFiliais.getState().filiais).toEqual(FILIAIS_DEMO)
  })

  it("usar troca a lista de filiais", () => {
    const centro = filialDeTeste("centro")

    useRegistroDeFiliais.getState().usar([centro])

    expect(useRegistroDeFiliais.getState().filiais).toEqual([centro])
  })

  it("filiaisDaLojaAtual devolve só as da loja, na ordem do cadastro", () => {
    useRegistroDeFiliais
      .getState()
      .usar([
        filialDeTeste("b", { ordem: 2 }),
        filialDeTeste("a", { ordem: 1 }),
        filialDeTeste("x", { lojaId: "adega", segmento: "adega" }),
      ])

    expect(filiaisDaLojaAtual("pizzaria").map((filial) => filial.id)).toEqual(["a", "b"])
  })

  it("guarda a lista no localStorage e a recupera ao reidratar", async () => {
    useRegistroDeFiliais.getState().usar([filialDeTeste("centro", { nome: "Centro novo" })])
    const salvo = localStorage.getItem(CHAVE)
    useRegistroDeFiliais.setState(useRegistroDeFiliais.getInitialState(), true)
    localStorage.setItem(CHAVE, salvo ?? "")

    await useRegistroDeFiliais.persist.rehydrate()

    expect(useRegistroDeFiliais.getState().filiais.map((filial) => filial.nome)).toEqual([
      "Centro novo",
    ])
  })

  it("valor guardado inválido volta às filiais de demonstração", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { filiais: [{ id: 1 }, "lixo"] }, version: 1 }),
    )

    await useRegistroDeFiliais.persist.rehydrate()

    expect(useRegistroDeFiliais.getState().filiais).toEqual(FILIAIS_DEMO)
  })

  it("sem nada guardado, reidratar mantém a lista atual", async () => {
    useRegistroDeFiliais.getState().usar([filialDeTeste("centro")])

    await useRegistroDeFiliais.persist.rehydrate()

    expect(useRegistroDeFiliais.getState().filiais.map((filial) => filial.id)).toEqual(["centro"])
  })

  it("salvar acrescenta uma filial nova e troca uma que já existe", () => {
    const { usar, salvar } = useRegistroDeFiliais.getState()
    usar([filialDeTeste("centro")])

    salvar(filialDeTeste("zona-sul", { ordem: 2 }))
    salvar(filialDeTeste("centro", { nome: "Centro velho" }))

    expect(
      useRegistroDeFiliais.getState().filiais.map((filial) => [filial.id, filial.nome]),
    ).toEqual([
      ["centro", "Centro velho"],
      ["zona-sul", "zona-sul"],
    ])
  })

  it("alternar desativa e reativa a filial", () => {
    const { usar, alternar } = useRegistroDeFiliais.getState()
    usar([filialDeTeste("centro"), filialDeTeste("zona-sul", { ordem: 2 })])

    expect(alternar("zona-sul")).toBe(true)
    expect(useRegistroDeFiliais.getState().filiais[1].ativa).toBe(false)

    expect(alternar("zona-sul")).toBe(true)
    expect(useRegistroDeFiliais.getState().filiais[1].ativa).toBe(true)
  })

  it("a última filial ativa da loja não pode ser desativada", () => {
    const { usar, alternar } = useRegistroDeFiliais.getState()
    usar([
      filialDeTeste("centro"),
      filialDeTeste("zona-sul", { ordem: 2, ativa: false }),
      filialDeTeste("adega", { lojaId: "adega", segmento: "adega" }),
    ])

    expect(alternar("centro")).toBe(false)
    expect(useRegistroDeFiliais.getState().filiais[0].ativa).toBe(true)
    expect(alternar("adega")).toBe(false)
  })

  it("alternar uma filial que não existe não muda nada", () => {
    useRegistroDeFiliais.getState().usar([filialDeTeste("centro")])

    expect(useRegistroDeFiliais.getState().alternar("outra")).toBe(false)
  })

  it("marca como hidratado depois de reidratar", async () => {
    expect(useRegistroDeFiliais.getState().hidratado).toBe(false)

    await useRegistroDeFiliais.persist.rehydrate()

    expect(useRegistroDeFiliais.getState().hidratado).toBe(true)
  })
})
