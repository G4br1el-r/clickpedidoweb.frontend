import { describe, expect, it } from "vitest"
import { filialDeTeste } from "./filial-de-teste"
import { idUnico, novaFilial, paraId } from "./nova-filial"

const DADOS = {
  lojaId: "pizzaria" as const,
  nome: "Zona Norte",
  modo: "variacao" as const,
  segmento: "pizzaria" as const,
  endereco: "Rua das Palmeiras, 50",
  telefone: "(12) 99111-2233",
}

describe("novaFilial", () => {
  it("monta a filial ativa, com o id da loja e do nome, sem produtos desligados", () => {
    expect(novaFilial(DADOS, [])).toEqual({
      id: "pizzaria-zona-norte",
      lojaId: "pizzaria",
      nome: "Zona Norte",
      modo: "variacao",
      segmento: "pizzaria",
      ativa: true,
      ordem: 1,
      endereco: "Rua das Palmeiras, 50",
      telefone: "(12) 99111-2233",
      produtosOcultos: [],
    })
  })

  it("tira acentos e símbolos do id e apara o nome", () => {
    expect(novaFilial({ ...DADOS, nome: "  São José!  " }, []).id).toBe("pizzaria-sao-jose")
    expect(novaFilial({ ...DADOS, nome: "  São José!  " }, []).nome).toBe("São José!")
  })

  it("nome repetido na loja ganha um número no id", () => {
    const existentes = [
      filialDeTeste("pizzaria-zona-norte"),
      filialDeTeste("pizzaria-zona-norte-2"),
    ]

    expect(novaFilial(DADOS, existentes).id).toBe("pizzaria-zona-norte-3")
  })

  it("entra no fim da ordem da própria loja", () => {
    const existentes = [
      filialDeTeste("a", { ordem: 1 }),
      filialDeTeste("b", { ordem: 4 }),
      filialDeTeste("c", { lojaId: "adega", segmento: "adega", ordem: 9 }),
    ]

    expect(novaFilial(DADOS, existentes).ordem).toBe(5)
  })

  it("variação sempre tem o segmento da loja, mesmo que outro seja passado", () => {
    expect(novaFilial({ ...DADOS, segmento: "lanchonete" }, []).segmento).toBe("pizzaria")
  })

  it("negócio próprio guarda o segmento escolhido", () => {
    const filial = novaFilial({ ...DADOS, modo: "proprio", segmento: "lanchonete" }, [])

    expect(filial).toMatchObject({ modo: "proprio", segmento: "lanchonete" })
  })
})

describe("paraId", () => {
  it("tira acentos, símbolos e espaços das pontas", () => {
    expect(paraId("  Ver Financeiro!  ")).toBe("ver-financeiro")
    expect(paraId("São José")).toBe("sao-jose")
  })
})

describe("idUnico", () => {
  it("devolve o id como está quando ninguém usa", () => {
    expect(idUnico("caixa", [{ id: "gerente" }])).toBe("caixa")
  })

  it("acrescenta um número quando já existe", () => {
    expect(idUnico("caixa", [{ id: "caixa" }, { id: "caixa-2" }])).toBe("caixa-3")
  })
})
