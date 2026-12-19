import { describe, expect, test } from "vitest"
import type { Bairro } from "../dados/tipos"
import {
  camposDosFiltrosDeBairros,
  filtrarBairros,
  VISOES_PRONTAS_DE_BAIRROS,
} from "./filtro-bairros"

const bairro = (nome: string, mudancas: Partial<Bairro> = {}): Bairro => ({
  id: nome,
  cidade: "Taubaté",
  nome,
  taxa: 6,
  ativo: true,
  ...mudancas,
})

const BAIRROS = [
  bairro("Centro", { taxa: 0 }),
  bairro("Jardim das Nações"),
  bairro("Vila São José", { ativo: false }),
  bairro("Vila Nunes", { cidade: "Lorena", taxa: 9 }),
  bairro("Cabelinha", { cidade: "Lorena", taxa: 0, ativo: false }),
]

const nomes = (lista: Bairro[]) => lista.map((item) => item.nome)

describe("filtrarBairros", () => {
  test("sem filtro, todos na ordem que chegaram", () => {
    expect(filtrarBairros(BAIRROS, {})).toHaveLength(5)
  })

  test("busca no nome, sem acento", () => {
    expect(nomes(filtrarBairros(BAIRROS, { busca: "nacoes" }))).toEqual(["Jardim das Nações"])
  })

  test("uma ou mais cidades", () => {
    expect(nomes(filtrarBairros(BAIRROS, { cidades: ["Lorena"] }))).toEqual([
      "Vila Nunes",
      "Cabelinha",
    ])
  })

  test("situações somam: sem taxa ou inativo", () => {
    expect(nomes(filtrarBairros(BAIRROS, { situacoes: ["sem-taxa", "inativos"] }))).toEqual([
      "Centro",
      "Vila São José",
      "Cabelinha",
    ])
    expect(nomes(filtrarBairros(BAIRROS, { situacoes: ["ativos"] }))).toEqual([
      "Centro",
      "Jardim das Nações",
      "Vila Nunes",
    ])
  })
})

describe("camposDosFiltrosDeBairros", () => {
  test("situação e cidade, cada uma contando com o outro filtro aplicado", () => {
    const [situacao, cidade] = camposDosFiltrosDeBairros(BAIRROS, {
      cidades: ["Lorena"],
      situacoes: ["inativos"],
    })

    expect(situacao).toEqual({
      id: "situacao",
      titulo: "Situação",
      opcoes: [
        { valor: "ativos", rotulo: "Ativos", quantidade: 1 },
        { valor: "inativos", rotulo: "Inativos", quantidade: 1 },
        { valor: "sem-taxa", rotulo: "Sem taxa", quantidade: 1 },
      ],
    })
    expect(cidade).toEqual({
      id: "cidade",
      titulo: "Cidade",
      opcoes: [
        { valor: "Lorena", rotulo: "Lorena", quantidade: 1 },
        { valor: "Taubaté", rotulo: "Taubaté", quantidade: 1 },
      ],
    })
  })
})

describe("VISOES_PRONTAS_DE_BAIRROS", () => {
  test("sem taxa e inativos, os que pedem revisão", () => {
    expect(VISOES_PRONTAS_DE_BAIRROS).toEqual([
      { id: "sem-taxa", nome: "Sem taxa", valores: { situacao: ["sem-taxa"] } },
      { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
    ])
  })
})
