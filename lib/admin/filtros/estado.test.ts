import { describe, expect, test } from "vitest"
import {
  alternarValor,
  chipsDosFiltros,
  quantosFiltrosAtivos,
  semFiltros,
  semValor,
  type VisaoDeFiltros,
  visaoQueCombina,
} from "./estado"

const CAMPOS = [
  {
    id: "status",
    titulo: "Status",
    opcoes: [
      { valor: "recebido", rotulo: "Recebido" },
      { valor: "cancelado", rotulo: "Cancelado" },
    ],
  },
  {
    id: "canal",
    titulo: "Canal",
    opcoes: [{ valor: "entrega", rotulo: "Entrega" }],
  },
]

describe("quantosFiltrosAtivos", () => {
  test("soma os valores escolhidos em todos os campos", () => {
    expect(quantosFiltrosAtivos({ status: ["recebido", "cancelado"], canal: ["entrega"] })).toBe(3)
  })

  test("sem nada escolhido, é zero", () => {
    expect(quantosFiltrosAtivos({ status: [], canal: [] })).toBe(0)
  })
})

describe("chipsDosFiltros", () => {
  test("um chip por valor, na ordem dos campos, com o título e o rótulo", () => {
    expect(
      chipsDosFiltros(CAMPOS, { canal: ["entrega"], status: ["cancelado", "recebido"] }),
    ).toEqual([
      { campo: "status", valor: "cancelado", texto: "Status: Cancelado" },
      { campo: "status", valor: "recebido", texto: "Status: Recebido" },
      { campo: "canal", valor: "entrega", texto: "Canal: Entrega" },
    ])
  })

  test("valor sem opção conhecida aparece como veio", () => {
    expect(chipsDosFiltros(CAMPOS, { canal: ["drive-thru"] })).toEqual([
      { campo: "canal", valor: "drive-thru", texto: "Canal: drive-thru" },
    ])
  })

  test("campo que não está na lista não vira chip", () => {
    expect(chipsDosFiltros(CAMPOS, { bairro: ["Centro"] })).toEqual([])
  })
})

describe("alternarValor, semValor e semFiltros", () => {
  test("alternar marca o valor que não estava e mantém os outros campos", () => {
    expect(alternarValor({ status: ["recebido"], canal: ["entrega"] }, "status", "pronto")).toEqual(
      { status: ["recebido", "pronto"], canal: ["entrega"] },
    )
  })

  test("alternar desmarca o valor que estava", () => {
    expect(alternarValor({ status: ["recebido", "pronto"] }, "status", "recebido")).toEqual({
      status: ["pronto"],
    })
  })

  test("alternar num campo ainda vazio cria a lista", () => {
    expect(alternarValor({}, "canal", "entrega")).toEqual({ canal: ["entrega"] })
  })

  test("semValor tira só aquele valor do campo", () => {
    expect(semValor({ status: ["recebido", "pronto"] }, "status", "pronto")).toEqual({
      status: ["recebido"],
    })
    expect(semValor({}, "status", "pronto")).toEqual({ status: [] })
  })

  test("semFiltros esvazia todos os campos da lista", () => {
    expect(semFiltros(CAMPOS)).toEqual({ status: [], canal: [] })
  })
})

describe("visaoQueCombina", () => {
  const VISOES: VisaoDeFiltros[] = [
    { id: "cancelados", nome: "Cancelados", valores: { status: ["cancelado"] } },
    {
      id: "andamento",
      nome: "Em andamento",
      valores: { status: ["recebido", "em-preparo"], canal: [] },
    },
  ]

  test("acha a visão com os mesmos valores, sem importar a ordem", () => {
    expect(visaoQueCombina(VISOES, { status: ["em-preparo", "recebido"] })).toBe("andamento")
  })

  test("campo vazio conta como ausente", () => {
    expect(visaoQueCombina(VISOES, { status: ["cancelado"], canal: [] })).toBe("cancelados")
  })

  test("um valor a mais já não combina", () => {
    expect(visaoQueCombina(VISOES, { status: ["cancelado"], canal: ["entrega"] })).toBeNull()
  })

  test("sem filtro nenhum, nenhuma visão combina", () => {
    expect(visaoQueCombina(VISOES, {})).toBeNull()
  })
})
