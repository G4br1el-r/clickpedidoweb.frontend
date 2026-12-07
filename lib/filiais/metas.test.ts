import { describe, expect, it } from "vitest"
import type { HorarioFuncionamento, Pedido } from "@/lib/admin/dados/tipos"
import type { Meta, SituacaoMeta } from "@/lib/admin/regras/dashboard/metas"
import { AGORA_DE_TESTE, pedidoDeTeste } from "@/lib/admin/regras/pedidos-de-teste"
import { filialDeTeste } from "./filial-de-teste"
import { situacaoDasFiliais, somarSituacoes } from "./metas"
import type { ComFilial, Filial } from "./tipos"

function situacao(mudancas: Partial<SituacaoMeta> = {}): SituacaoMeta {
  return {
    mes: { meta: 10000, realizado: 4000, percentual: 40 },
    hoje: { meta: 500, realizado: 200 },
    projecao: 9000,
    emRisco: false,
    pedidos: { meta: 400, realizado: 150 },
    ...mudancas,
  }
}

describe("somarSituacoes", () => {
  it("sem nenhuma meta, não há situação consolidada", () => {
    expect(somarSituacoes([])).toBeNull()
  })

  it("soma meta e realizado do mês e recalcula o percentual", () => {
    const total = somarSituacoes([
      situacao(),
      situacao({ mes: { meta: 5000, realizado: 3500, percentual: 70 } }),
    ])

    expect(total?.mes).toEqual({ meta: 15000, realizado: 7500, percentual: 50 })
  })

  it("soma a meta e o realizado de hoje", () => {
    const total = somarSituacoes([situacao(), situacao({ hoje: { meta: 300, realizado: 350 } })])

    expect(total?.hoje).toEqual({ meta: 800, realizado: 550 })
  })

  it("soma a projeção quando todas as filiais já têm projeção", () => {
    const total = somarSituacoes([situacao(), situacao({ projecao: 6000 })])

    expect(total?.projecao).toBe(15000)
  })

  it("sem projeção em alguma filial, a consolidada também não tem", () => {
    const total = somarSituacoes([situacao(), situacao({ projecao: null })])

    expect(total?.projecao).toBeNull()
  })

  it("está em risco se qualquer filial estiver", () => {
    const total = somarSituacoes([situacao(), situacao({ emRisco: true })])

    expect(total?.emRisco).toBe(true)
  })

  it("soma a meta de pedidos quando todas têm, senão fica sem", () => {
    const todas = somarSituacoes([situacao(), situacao({ pedidos: { meta: 100, realizado: 50 } })])
    const algumaSem = somarSituacoes([situacao(), situacao({ pedidos: null })])

    expect(todas?.pedidos).toEqual({ meta: 500, realizado: 200 })
    expect(algumaSem?.pedidos).toBeNull()
  })
})

const TODOS_OS_DIAS: HorarioFuncionamento[] = [0, 1, 2, 3, 4, 5, 6].map((dia) => ({
  dia,
  aberto: true,
  abre: "10:00",
  fecha: "22:00",
}))
const CENTRO = filialDeTeste("centro")
const ZONA_SUL = filialDeTeste("zona-sul", { ordem: 2 })
const DIA_DO_MES = new Date(2026, 10, 5, 12)

const pedido = (id: number, filialId: string, total: number): ComFilial<Pedido> => ({
  ...pedidoDeTeste(id, DIA_DO_MES, total),
  filialId,
})

function consolidar(mudancas: {
  filiais?: Filial[]
  metas?: Record<string, Meta>
  horarios?: Record<string, HorarioFuncionamento[]>
  pedidos?: ComFilial<Pedido>[]
}) {
  const metas = mudancas.metas ?? {}
  const horarios = mudancas.horarios ?? { centro: TODOS_OS_DIAS, "zona-sul": TODOS_OS_DIAS }
  return situacaoDasFiliais({
    filiais: mudancas.filiais ?? [CENTRO, ZONA_SUL],
    metaDe: (filial) => metas[filial.id],
    horariosDe: (filial) => horarios[filial.id],
    pedidos: mudancas.pedidos ?? [],
    agora: AGORA_DE_TESTE,
  })
}

describe("situacaoDasFiliais", () => {
  const metas = {
    centro: { faturamento: 10_000, pedidos: null },
    "zona-sul": { faturamento: 5_000, pedidos: null },
  }

  it("soma a meta e o vendido de cada filial no mês", () => {
    const situacao = consolidar({
      metas,
      pedidos: [pedido(1, "centro", 300), pedido(2, "centro", 200), pedido(3, "zona-sul", 150)],
    })

    expect(situacao?.mes).toEqual({
      meta: 15_000,
      realizado: 650,
      percentual: (650 / 15_000) * 100,
    })
  })

  it("o pedido de uma filial não entra na conta da outra", () => {
    const situacao = consolidar({
      metas: { centro: metas.centro },
      pedidos: [pedido(1, "centro", 300), pedido(2, "zona-sul", 999)],
    })

    expect(situacao?.mes.realizado).toBe(300)
  })

  it("filial sem meta definida fica fora da soma", () => {
    const situacao = consolidar({
      metas: { centro: metas.centro },
      pedidos: [pedido(1, "centro", 300)],
    })

    expect(situacao?.mes.meta).toBe(10_000)
  })

  it("sem nenhuma meta definida, não há situação", () => {
    expect(consolidar({ pedidos: [pedido(1, "centro", 300)] })).toBeNull()
  })

  it("filial cujos horários ainda não chegaram fica fora da soma", () => {
    const situacao = consolidar({
      metas,
      horarios: { centro: TODOS_OS_DIAS },
      pedidos: [pedido(1, "centro", 300)],
    })

    expect(situacao?.mes.meta).toBe(10_000)
  })

  it("pedido cancelado não conta como vendido", () => {
    const cancelado = { ...pedido(2, "centro", 500), status: "cancelado" as const }

    const situacao = consolidar({ metas, pedidos: [pedido(1, "centro", 300), cancelado] })

    expect(situacao?.mes.realizado).toBe(300)
  })
})
