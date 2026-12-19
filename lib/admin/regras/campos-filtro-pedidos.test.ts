import { describe, expect, test } from "vitest"
import type { Pedido } from "../dados/tipos"
import { camposDosFiltrosDePedidos, VISOES_PRONTAS_DE_PEDIDOS } from "./campos-filtro-pedidos"
import { PEDIDOS_DE_TESTE } from "./pedidos-de-teste"

const campo = (campos: ReturnType<typeof camposDosFiltrosDePedidos>, id: string) =>
  campos.find((item) => item.id === id)

const entregaEm = (id: number, bairro: string, mudancas: Partial<Pedido> = {}): Pedido => ({
  ...PEDIDOS_DE_TESTE[2],
  id,
  numero: id,
  endereco: { cep: "12000000", logradouro: "Rua A", numero: "1", bairro, cidade: "Taubaté" },
  ...mudancas,
})

describe("camposDosFiltrosDePedidos", () => {
  test("monta os campos na ordem da folha, com os títulos dos chips", () => {
    expect(camposDosFiltrosDePedidos(PEDIDOS_DE_TESTE, {}, []).map((item) => item.titulo)).toEqual([
      "Status",
      "Canal",
      "Pagamento",
      "Origem",
      "Motivo",
      "Bairro",
      "Motoboy",
      "Cliente",
    ])
  })

  test("status na ordem em que o pedido anda, com a contagem e o rótulo", () => {
    expect(campo(camposDosFiltrosDePedidos(PEDIDOS_DE_TESTE, {}, []), "status")?.opcoes).toEqual([
      { valor: "aguardando-pagamento", rotulo: "Aguardando pagamento", quantidade: 1 },
      { valor: "em-preparo", rotulo: "Em preparo", quantidade: 1 },
      { valor: "concluido", rotulo: "Concluído", quantidade: 5 },
      { valor: "cancelado", rotulo: "Cancelado", quantidade: 1 },
    ])
  })

  test("as contagens de um campo respeitam os filtros dos outros", () => {
    const campos = camposDosFiltrosDePedidos(PEDIDOS_DE_TESTE, { tipos: ["entrega"] }, [])

    expect(campo(campos, "status")?.opcoes.map((opcao) => opcao.quantidade)).toEqual([1, 1, 1, 1])
    expect(campo(campos, "canal")?.opcoes).toEqual([
      { valor: "entrega", rotulo: "Entrega", quantidade: 4 },
      { valor: "retirada", rotulo: "Retirada no balcão", quantidade: 3 },
      { valor: "mesa", rotulo: "Mesa no salão", quantidade: 1 },
    ])
  })

  test("o valor escolhido aparece mesmo sem nenhum pedido, com zero", () => {
    const campos = camposDosFiltrosDePedidos(PEDIDOS_DE_TESTE, { status: ["pronto"] }, [])

    expect(campo(campos, "status")?.opcoes).toContainEqual({
      valor: "pronto",
      rotulo: "Pronto",
      quantidade: 0,
    })
  })

  test("pagamento, origem e motivo usam os rótulos da casa", () => {
    const campos = camposDosFiltrosDePedidos(PEDIDOS_DE_TESTE, {}, [])

    expect(campo(campos, "pagamento")?.opcoes.map((opcao) => opcao.rotulo)).toEqual([
      "Pix",
      "Dinheiro",
      "Cartão na maquininha",
    ])
    expect(campo(campos, "origem")?.opcoes).toEqual([
      { valor: "site", rotulo: "Site", quantidade: 8 },
    ])
    expect(campo(campos, "motivo")?.opcoes).toEqual([
      { valor: "nao-informado", rotulo: "Não informado", quantidade: 1 },
    ])
  })

  test("bairros do mais pedido para o menos, e em ordem alfabética no empate", () => {
    const pedidos = [
      entregaEm(80, "Vila Nova"),
      entregaEm(81, "Centro"),
      entregaEm(82, "Centro"),
      entregaEm(83, "Areão"),
    ]

    expect(
      camposDosFiltrosDePedidos(pedidos, { bairros: ["Esplanada"] }, []).find(
        (item) => item.id === "bairro",
      )?.opcoes,
    ).toEqual([
      { valor: "Centro", rotulo: "Centro", quantidade: 2 },
      { valor: "Areão", rotulo: "Areão", quantidade: 1 },
      { valor: "Vila Nova", rotulo: "Vila Nova", quantidade: 1 },
      { valor: "Esplanada", rotulo: "Esplanada", quantidade: 0 },
    ])
  })

  test("motoboy pelo nome, com Sem motoboy primeiro e o id quando não acha o nome", () => {
    const pedidos = [
      entregaEm(80, "Centro", { motoboyId: "leo" }),
      entregaEm(81, "Centro", { motoboyId: "ana" }),
      entregaEm(82, "Centro", { motoboyId: "sumiu" }),
      entregaEm(83, "Centro"),
    ]
    const motoboys = [
      { id: "leo", nome: "Léo" },
      { id: "ana", nome: "Ana" },
    ]

    expect(campo(camposDosFiltrosDePedidos(pedidos, {}, motoboys), "motoboy")?.opcoes).toEqual([
      { valor: "sem-motoboy", rotulo: "Sem motoboy", quantidade: 1 },
      { valor: "ana", rotulo: "Ana", quantidade: 1 },
      { valor: "leo", rotulo: "Léo", quantidade: 1 },
      { valor: "sumiu", rotulo: "sumiu", quantidade: 1 },
    ])
  })

  test("cliente aparece pelo telefone formatado, com o nome como detalhe", () => {
    const pedidos = [
      entregaEm(80, "Centro", { cliente: { nome: "Ana", telefone: "12991234567" } }),
      entregaEm(81, "Centro", { cliente: { nome: "Ana Paula", telefone: "12991234567" } }),
      entregaEm(82, "Centro", { cliente: { nome: "Bia", telefone: "12988887777" } }),
    ]

    expect(
      campo(camposDosFiltrosDePedidos(pedidos, { clientes: ["12900000000"] }, []), "cliente")
        ?.opcoes,
    ).toEqual([
      { valor: "12991234567", rotulo: "(12) 99123-4567", detalhe: "Ana Paula", quantidade: 2 },
      { valor: "12988887777", rotulo: "(12) 98888-7777", detalhe: "Bia", quantidade: 1 },
      { valor: "12900000000", rotulo: "(12) 90000-0000", quantidade: 0 },
    ])
  })
})

describe("VISOES_PRONTAS_DE_PEDIDOS", () => {
  test("cada visão usa só campos que a folha conhece", () => {
    const ids = new Set(camposDosFiltrosDePedidos([], {}, []).map((item) => item.id))

    for (const visao of VISOES_PRONTAS_DE_PEDIDOS) {
      for (const chave of Object.keys(visao.valores)) expect(ids).toContain(chave)
    }
  })

  test("as visões da operação estão lá", () => {
    expect(VISOES_PRONTAS_DE_PEDIDOS.map((visao) => visao.nome)).toEqual([
      "Em andamento",
      "Aguardando pagamento",
      "Prontos para sair",
      "Entregas sem motoboy",
      "Mesas abertas",
      "Cancelados",
    ])
  })
})
