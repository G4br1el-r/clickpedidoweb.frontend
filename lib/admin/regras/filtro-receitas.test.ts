import { describe, expect, test } from "vitest"
import type { Receita } from "../dados/tipos"
import {
  camposDosFiltrosDeReceitas,
  filtrarReceitas,
  VISOES_PRONTAS_DE_RECEITAS,
} from "./filtro-receitas"

const receita = (id: string, mudancas: Partial<Receita> = {}): Receita => ({
  id,
  recebidaEm: "2026-11-13T10:00:00-03:00",
  canal: "site",
  paciente: { nome: "Paciente", telefone: "12991110000" },
  prescritor: { nome: "Dra. Helena Prado", conselho: "CRM", numero: "123456", uf: "SP" },
  tipo: "simples",
  emitidaEm: "2026-11-10",
  itens: [],
  ...mudancas,
})

const RECEITAS = [
  receita("r1", { paciente: { nome: "Márcia Lopes", telefone: "12988887777" } }),
  receita("r2", { tipo: "antimicrobiano", canal: "whatsapp", pedidoNumero: 1412 }),
  receita("r3", { tipo: "notificacao-b", canal: "balcao" }),
  receita("r4", { tipo: "antimicrobiano", canal: "site" }),
]
const COM_PENDENCIA = new Set(["r2", "r3"])
const pendente = (item: Receita) => COM_PENDENCIA.has(item.id)

const ids = (lista: Receita[]) => lista.map((item) => item.id)

describe("filtrarReceitas", () => {
  test("busca no paciente sem acento, no prescritor, no telefone e no número do pedido", () => {
    expect(ids(filtrarReceitas(RECEITAS, pendente, { busca: "marcia" }))).toEqual(["r1"])
    expect(ids(filtrarReceitas(RECEITAS, pendente, { busca: "helena" }))).toHaveLength(4)
    expect(ids(filtrarReceitas(RECEITAS, pendente, { busca: "8888" }))).toEqual(["r1"])
    expect(ids(filtrarReceitas(RECEITAS, pendente, { busca: "1412" }))).toEqual(["r2"])
  })

  test("tipo, canal e pendência cortam juntos", () => {
    expect(
      ids(filtrarReceitas(RECEITAS, pendente, { tipos: ["antimicrobiano"], canais: ["site"] })),
    ).toEqual(["r4"])
    expect(ids(filtrarReceitas(RECEITAS, pendente, { pendencia: ["com-pendencia"] }))).toEqual([
      "r2",
      "r3",
    ])
  })
})

describe("camposDosFiltrosDeReceitas", () => {
  test("tipo, canal e pendência, contando com os outros filtros aplicados", () => {
    const [tipo, canal, pendencia] = camposDosFiltrosDeReceitas(RECEITAS, pendente, {
      canais: ["site"],
    })

    expect(tipo.opcoes.map(({ valor, quantidade }) => [valor, quantidade])).toEqual([
      ["simples", 1],
      ["antimicrobiano", 1],
      ["controle-especial", 0],
      ["notificacao-b", 0],
      ["notificacao-a", 0],
    ])
    expect(tipo.opcoes[1].rotulo).toBe("Receita de antimicrobiano")
    expect(canal).toEqual({
      id: "canal",
      titulo: "Canal",
      opcoes: [
        { valor: "site", rotulo: "Site", quantidade: 2 },
        { valor: "whatsapp", rotulo: "WhatsApp", quantidade: 1 },
        { valor: "balcao", rotulo: "Balcão", quantidade: 1 },
      ],
    })
    expect(pendencia).toEqual({
      id: "pendencia",
      titulo: "Conferência",
      opcoes: [
        { valor: "com-pendencia", rotulo: "Com pendência", quantidade: 0 },
        { valor: "sem-pendencia", rotulo: "Sem pendência", quantidade: 2 },
      ],
    })
  })
})

describe("VISOES_PRONTAS_DE_RECEITAS", () => {
  test("com pendência e as que exigem retenção da via", () => {
    expect(VISOES_PRONTAS_DE_RECEITAS).toEqual([
      { id: "com-pendencia", nome: "Com pendência", valores: { pendencia: ["com-pendencia"] } },
      {
        id: "controlados",
        nome: "Controlados",
        valores: { tipo: ["controle-especial", "notificacao-b", "notificacao-a"] },
      },
      { id: "antimicrobianos", nome: "Antimicrobianos", valores: { tipo: ["antimicrobiano"] } },
    ])
  })
})
