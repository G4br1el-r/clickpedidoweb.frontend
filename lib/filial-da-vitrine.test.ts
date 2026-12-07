import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { filialDeTeste } from "@/lib/filiais/filial-de-teste"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import {
  filialDaLoja,
  useFiliaisAtivasDaLoja,
  useFilialCarregada,
  useFilialDaLoja,
  useFilialDaVitrine,
} from "./filial-da-vitrine"

const CHAVE = "clickpedido-filial"

beforeEach(() => {
  localStorage.clear()
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

describe("escolha de filial da vitrine", () => {
  test("começa sem escolha e lembra a filial de cada loja", () => {
    expect(useFilialDaVitrine.getState().escolhas).toEqual({})
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    useFilialDaVitrine.getState().escolher("adega", "adega-centro")
    expect(useFilialDaVitrine.getState().escolhas).toEqual({
      pizzaria: "pizzaria-zona-sul",
      adega: "adega-centro",
    })
  })

  test("grava no localStorage só as escolhas", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-centro")
    expect(JSON.parse(localStorage.getItem(CHAVE) ?? "{}")).toEqual({
      state: { escolhas: { pizzaria: "pizzaria-centro" } },
      version: 1,
    })
  })

  test("reidratar recupera as escolhas e marca como hidratada", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-zona-sul" } }, version: 1 }),
    )
    await useFilialDaVitrine.persist.rehydrate()
    expect(useFilialDaVitrine.getState()).toMatchObject({
      escolhas: { pizzaria: "pizzaria-zona-sul" },
      hidratada: true,
    })
  })

  test("valor guardado inválido vira sem escolha", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { escolhas: { pizzaria: 7, adega: "adega-centro" } }, version: 1 }),
    )
    await useFilialDaVitrine.persist.rehydrate()
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ adega: "adega-centro" })

    localStorage.setItem(CHAVE, JSON.stringify({ state: { escolhas: "x" }, version: 1 }))
    await useFilialDaVitrine.persist.rehydrate()
    expect(useFilialDaVitrine.getState().escolhas).toEqual({})
  })
})

describe("filialDaLoja", () => {
  test("loja com 2+ filiais ativas e sem escolha não tem filial", () => {
    expect(filialDaLoja("pizzaria")).toBeNull()
  })

  test("devolve a filial escolhida da loja", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    expect(filialDaLoja("pizzaria")?.nome).toBe("Zona Sul")
  })

  test("escolha de filial que ficou inativa vale como sem escolha", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    useRegistroDeFiliais.getState().alternar("pizzaria-zona-sul")
    expect(filialDaLoja("pizzaria")).toBeNull()
    useRegistroDeFiliais.getState().alternar("pizzaria-burger-house")
    expect(filialDaLoja("pizzaria")).toBeNull()
  })

  test("loja com uma filial ativa só não tem o que escolher: segue a loja base", () => {
    expect(filialDaLoja("farmacia")).toBeNull()
  })

  test("lojas são independentes", () => {
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    expect(filialDaLoja("adega")).toBeNull()
  })
})

describe("useFilialDaLoja", () => {
  test("acompanha a escolha e o registro", () => {
    const { result } = renderHook(() => useFilialDaLoja("pizzaria"))
    expect(result.current).toBeNull()
    act(() => useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-burger-house"))
    expect(result.current?.nome).toBe("Burger House")
    act(() =>
      useRegistroDeFiliais
        .getState()
        .usar([
          filialDeTeste("so", { lojaId: "pizzaria" }),
          filialDeTeste("dois", { lojaId: "pizzaria", ordem: 2 }),
        ]),
    )
    expect(result.current).toBeNull()
    act(() => useFilialDaVitrine.getState().escolher("pizzaria", "dois"))
    expect(result.current?.id).toBe("dois")
  })
})

describe("useFiliaisAtivasDaLoja", () => {
  test("lista as filiais ativas da loja, na ordem do cadastro", () => {
    const { result } = renderHook(() => useFiliaisAtivasDaLoja("pizzaria"))
    expect(result.current.map((filial) => filial.id)).toEqual([
      "pizzaria-centro",
      "pizzaria-zona-sul",
      "pizzaria-burger-house",
    ])
    act(() => useRegistroDeFiliais.getState().alternar("pizzaria-zona-sul"))
    expect(result.current.map((filial) => filial.id)).toEqual([
      "pizzaria-centro",
      "pizzaria-burger-house",
    ])
  })
})

describe("useFilialCarregada", () => {
  test("lê a escolha salva ao montar", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { escolhas: { adega: "adega-vila" } }, version: 1 }),
    )
    renderHook(() => useFilialCarregada())
    await act(async () => {})
    expect(useFilialDaVitrine.getState()).toMatchObject({
      escolhas: { adega: "adega-vila" },
      hidratada: true,
    })
    expect(useRegistroDeFiliais.getState().hidratado).toBe(true)
  })
})
