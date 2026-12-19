import { describe, expect, test } from "vitest"
import type { MovimentoControlado, Produto } from "../dados/tipos"
import {
  camposDosFiltrosDeControlados,
  filtrarMovimentos,
  VISOES_PRONTAS_DE_CONTROLADOS,
} from "./filtro-controlados"

const produto = (id: string, nome: string, lista: string): Produto =>
  ({ id, nome, medicamento: { lista } }) as unknown as Produto

const PRODUTOS = [
  produto("clona", "Clonazepam 2 mg", "B1"),
  produto("sertra", "Sertralina 50 mg", "C1"),
  produto("morfina", "Morfina 10 mg", "A1"),
]

const movimento = (
  id: string,
  produtoId: string,
  tipo: MovimentoControlado["tipo"],
  extra: Partial<MovimentoControlado> = {},
): MovimentoControlado => ({
  id,
  produtoId,
  em: "2026-11-13T10:00:00-03:00",
  tipo,
  quantidade: 1,
  documento: `DOC-${id}`,
  ...extra,
})

const MOVIMENTOS = [
  movimento("m1", "clona", "entrada", { documento: "NF 4512" }),
  movimento("m2", "clona", "saida", { paciente: "Márcia Lopes", prescritor: "Dr. Paulo" }),
  movimento("m3", "sertra", "saida"),
  movimento("m4", "morfina", "perda"),
]

const ids = (lista: MovimentoControlado[]) => lista.map((item) => item.id)

describe("filtrarMovimentos", () => {
  test("busca no medicamento, no documento, no paciente e no prescritor, sem acento", () => {
    expect(ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { busca: "clonaz" }))).toEqual(["m1", "m2"])
    expect(ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { busca: "4512" }))).toEqual(["m1"])
    expect(ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { busca: "marcia" }))).toEqual(["m2"])
    expect(ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { busca: "paulo" }))).toEqual(["m2"])
  })

  test("tipo de movimento e lista cortam juntos", () => {
    expect(
      ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { tipos: ["saida"], listas: ["C1"] })),
    ).toEqual(["m3"])
    expect(ids(filtrarMovimentos(MOVIMENTOS, PRODUTOS, { tipos: ["entrada", "perda"] }))).toEqual([
      "m1",
      "m4",
    ])
  })
})

describe("camposDosFiltrosDeControlados", () => {
  test("movimento e lista, cada um contando com o outro filtro aplicado", () => {
    expect(camposDosFiltrosDeControlados(MOVIMENTOS, PRODUTOS, { listas: ["B1"] })).toEqual([
      {
        id: "movimento",
        titulo: "Movimento",
        opcoes: [
          { valor: "entrada", rotulo: "Entrada", quantidade: 1 },
          { valor: "saida", rotulo: "Saída", quantidade: 1 },
          { valor: "perda", rotulo: "Perda", quantidade: 0 },
        ],
      },
      {
        id: "lista",
        titulo: "Lista",
        opcoes: [
          { valor: "A1", rotulo: "Lista A1", quantidade: 1 },
          { valor: "B1", rotulo: "Lista B1", quantidade: 2 },
          { valor: "C1", rotulo: "Lista C1", quantidade: 1 },
        ],
      },
    ])
  })
})

describe("VISOES_PRONTAS_DE_CONTROLADOS", () => {
  test("as saídas por receita e as perdas, o que a fiscalização mais pede", () => {
    expect(VISOES_PRONTAS_DE_CONTROLADOS).toEqual([
      { id: "saidas", nome: "Saídas", valores: { movimento: ["saida"] } },
      { id: "perdas", nome: "Perdas", valores: { movimento: ["perda"] } },
    ])
  })
})
