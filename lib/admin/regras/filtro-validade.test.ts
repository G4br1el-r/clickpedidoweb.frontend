import { describe, expect, test } from "vitest"
import type { Lote, Produto } from "../dados/tipos"
import type { ValidadeLote } from "./farmacia"
import {
  camposDosFiltrosDaValidade,
  filtrarLotes,
  type LinhaDoLote,
  VISOES_PRONTAS_DA_VALIDADE,
} from "./filtro-validade"

const linha = (
  codigo: string,
  nome: string,
  validade: ValidadeLote,
  estoqueBaixo = false,
): LinhaDoLote => ({
  lote: { id: codigo, codigo, produtoId: nome } as Lote,
  produto: { id: nome, nome } as Produto,
  situacao: { validade, dias: 0, estoqueBaixo },
})

const LINHAS = [
  linha("L1", "Dipirona", "vencido"),
  linha("L2", "Amoxicilina", "vence-em-30", true),
  linha("L3", "Losartana", "vence-em-90"),
  linha("L4", "Dipirona", "em-dia", true),
]

const codigos = (lista: LinhaDoLote[]) => lista.map((item) => item.lote.codigo)

describe("filtrarLotes", () => {
  test("busca no nome do produto ou no código do lote", () => {
    expect(codigos(filtrarLotes(LINHAS, { busca: "dipi" }))).toEqual(["L1", "L4"])
    expect(codigos(filtrarLotes(LINHAS, { busca: "l3" }))).toEqual(["L3"])
  })

  test("várias validades somam, e o estoque baixo corta junto", () => {
    expect(codigos(filtrarLotes(LINHAS, { validades: ["vencido", "vence-em-30"] }))).toEqual([
      "L1",
      "L2",
    ])
    expect(
      codigos(filtrarLotes(LINHAS, { validades: ["vence-em-30", "em-dia"], reposicao: ["baixo"] })),
    ).toEqual(["L2", "L4"])
  })
})

describe("camposDosFiltrosDaValidade", () => {
  test("validade e reposição, cada uma contando com a outra aplicada", () => {
    expect(camposDosFiltrosDaValidade(LINHAS, { reposicao: ["baixo"] })).toEqual([
      {
        id: "validade",
        titulo: "Validade",
        opcoes: [
          { valor: "vencido", rotulo: "Vencidos", quantidade: 0 },
          { valor: "vence-em-30", rotulo: "Vencem em 30 dias", quantidade: 1 },
          { valor: "vence-em-90", rotulo: "Vencem em 90 dias", quantidade: 0 },
          { valor: "em-dia", rotulo: "Em dia", quantidade: 1 },
        ],
      },
      {
        id: "reposicao",
        titulo: "Reposição",
        opcoes: [{ valor: "baixo", rotulo: "Estoque baixo", quantidade: 2 }],
      },
    ])
  })
})

describe("VISOES_PRONTAS_DA_VALIDADE", () => {
  test("as mesmas faixas que a farmácia acompanha", () => {
    expect(VISOES_PRONTAS_DA_VALIDADE.map((visao) => [visao.nome, visao.valores])).toEqual([
      ["Vencidos", { validade: ["vencido"] }],
      ["Vencem em 30 dias", { validade: ["vence-em-30"] }],
      ["Vencem em 90 dias", { validade: ["vence-em-90"] }],
      ["Estoque baixo", { reposicao: ["baixo"] }],
    ])
  })
})
