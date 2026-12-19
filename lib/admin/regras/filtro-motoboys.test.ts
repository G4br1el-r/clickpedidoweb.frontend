import { describe, expect, test } from "vitest"
import type { Motoboy, Pedido, StatusPedido } from "../dados/tipos"
import {
  camposDosFiltrosDeMotoboys,
  filtrarMotoboys,
  motoboysEmRota,
  VISOES_PRONTAS_DE_MOTOBOYS,
} from "./filtro-motoboys"
import { PEDIDOS_DE_TESTE } from "./pedidos-de-teste"

const motoboy = (id: string, nome: string, mudancas: Partial<Motoboy> = {}): Motoboy => ({
  id,
  nome,
  telefone: "12991110000",
  ativo: true,
  ...mudancas,
})

const MOTOBOYS = [
  motoboy("m1", "Léo"),
  motoboy("m2", "Davi Souza", { telefone: "12988887777" }),
  motoboy("m3", "Caio", { ativo: false }),
]

const entrega = (id: number, motoboyId: string, status: StatusPedido): Pedido => ({
  ...PEDIDOS_DE_TESTE[2],
  id,
  tipo: "entrega",
  motoboyId,
  status,
})

const nomes = (lista: Motoboy[]) => lista.map((item) => item.nome)

describe("motoboysEmRota", () => {
  test("quem tem entrega na rua agora; entregue ou pedido de balcão não contam", () => {
    const pedidos = [
      entrega(1, "m2", "saiu-para-entrega"),
      entrega(2, "m1", "concluido"),
      { ...entrega(3, "m3", "saiu-para-entrega"), tipo: "retirada" as const },
    ]
    expect([...motoboysEmRota(pedidos)]).toEqual(["m2"])
  })
})

describe("filtrarMotoboys", () => {
  const emRota = new Set(["m2"])

  test("busca pelo nome sem acento ou pelo telefone", () => {
    expect(nomes(filtrarMotoboys(MOTOBOYS, emRota, { busca: "leo" }))).toEqual(["Léo"])
    expect(nomes(filtrarMotoboys(MOTOBOYS, emRota, { busca: "8888" }))).toEqual(["Davi Souza"])
  })

  test("situação e agora cortam juntos", () => {
    expect(nomes(filtrarMotoboys(MOTOBOYS, emRota, { situacoes: ["inativos"] }))).toEqual(["Caio"])
    expect(
      nomes(filtrarMotoboys(MOTOBOYS, emRota, { situacoes: ["ativos"], agora: ["livres"] })),
    ).toEqual(["Léo"])
    expect(nomes(filtrarMotoboys(MOTOBOYS, emRota, { agora: ["em-rota"] }))).toEqual(["Davi Souza"])
  })
})

describe("camposDosFiltrosDeMotoboys", () => {
  test("situação e agora, cada contagem com o outro filtro aplicado", () => {
    const campos = camposDosFiltrosDeMotoboys(MOTOBOYS, new Set(["m2"]), {
      agora: ["livres"],
    })

    expect(campos).toEqual([
      {
        id: "situacao",
        titulo: "Situação",
        opcoes: [
          { valor: "ativos", rotulo: "Ativos", quantidade: 1 },
          { valor: "inativos", rotulo: "Inativos", quantidade: 1 },
        ],
      },
      {
        id: "agora",
        titulo: "Agora",
        opcoes: [
          { valor: "livres", rotulo: "Livres", quantidade: 2 },
          { valor: "em-rota", rotulo: "Em rota", quantidade: 1 },
        ],
      },
    ])
  })
})

describe("VISOES_PRONTAS_DE_MOTOBOYS", () => {
  test("livres agora são os ativos sem entrega na rua", () => {
    expect(VISOES_PRONTAS_DE_MOTOBOYS).toEqual([
      {
        id: "livres-agora",
        nome: "Livres agora",
        valores: { situacao: ["ativos"], agora: ["livres"] },
      },
      { id: "em-rota", nome: "Em rota", valores: { agora: ["em-rota"] } },
      { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
    ])
  })
})
