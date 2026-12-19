import { describe, expect, test } from "vitest"
import { contarComOsOutrosFiltros } from "./facetas"

type Fruta = { nome: string; cor: string; tamanho: string }
type FiltrosFruta = { cores?: string[]; tamanhos?: string[] }

const FRUTAS: Fruta[] = [
  { nome: "maçã", cor: "vermelha", tamanho: "medio" },
  { nome: "morango", cor: "vermelha", tamanho: "pequeno" },
  { nome: "banana", cor: "amarela", tamanho: "medio" },
  { nome: "limão", cor: "verde", tamanho: "pequeno" },
  { nome: "melancia", cor: "verde", tamanho: "grande" },
]

const SEM_FILTROS: FiltrosFruta = {}

const filtrarFrutas = (frutas: readonly Fruta[], { cores, tamanhos }: FiltrosFruta) =>
  frutas.filter(
    (fruta) =>
      (!cores?.length || cores.includes(fruta.cor)) &&
      (!tamanhos?.length || tamanhos.includes(fruta.tamanho)),
  )

describe("contarComOsOutrosFiltros", () => {
  test("sem filtro, conta todos os itens por valor", () => {
    const contagem = contarComOsOutrosFiltros(
      FRUTAS,
      SEM_FILTROS,
      "cores",
      filtrarFrutas,
      (fruta) => fruta.cor,
    )

    expect(Object.fromEntries(contagem)).toEqual({ vermelha: 2, amarela: 1, verde: 2 })
  })

  test("respeita os outros filtros e ignora o do próprio campo", () => {
    const filtros = { cores: ["amarela"], tamanhos: ["pequeno"] }

    const cores = contarComOsOutrosFiltros(
      FRUTAS,
      filtros,
      "cores",
      filtrarFrutas,
      (fruta) => fruta.cor,
    )
    const tamanhos = contarComOsOutrosFiltros(
      FRUTAS,
      filtros,
      "tamanhos",
      filtrarFrutas,
      (fruta) => fruta.tamanho,
    )

    expect(Object.fromEntries(cores)).toEqual({ vermelha: 1, verde: 1 })
    expect(Object.fromEntries(tamanhos)).toEqual({ medio: 1 })
  })

  test("o item sem valor no campo não entra na contagem", () => {
    const contagem = contarComOsOutrosFiltros(
      FRUTAS,
      SEM_FILTROS,
      "cores",
      filtrarFrutas,
      (fruta) => (fruta.cor === "verde" ? undefined : fruta.cor),
    )

    expect(Object.fromEntries(contagem)).toEqual({ vermelha: 2, amarela: 1 })
  })
})
