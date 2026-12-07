import type { HorarioFuncionamento, Pedido } from "@/lib/admin/dados/tipos"
import { type Meta, type SituacaoMeta, situacaoDaMeta } from "@/lib/admin/regras/dashboard/metas"
import type { ComFilial, Filial } from "./tipos"

const PERCENTUAL_TOTAL = 100

export function somarSituacoes(situacoes: SituacaoMeta[]): SituacaoMeta | null {
  if (situacoes.length === 0) return null

  const metaDoMes = situacoes.reduce((total, situacao) => total + situacao.mes.meta, 0)
  const realizadoDoMes = situacoes.reduce((total, situacao) => total + situacao.mes.realizado, 0)
  const projecoes = situacoes.map((situacao) => situacao.projecao)
  const metasDePedidos = situacoes.map((situacao) => situacao.pedidos)

  return {
    mes: {
      meta: metaDoMes,
      realizado: realizadoDoMes,
      percentual: (realizadoDoMes / metaDoMes) * PERCENTUAL_TOTAL,
    },
    hoje: {
      meta: situacoes.reduce((total, situacao) => total + situacao.hoje.meta, 0),
      realizado: situacoes.reduce((total, situacao) => total + situacao.hoje.realizado, 0),
    },
    projecao: projecoes.every((projecao) => projecao !== null)
      ? projecoes.reduce((total, projecao) => total + projecao, 0)
      : null,
    emRisco: situacoes.some((situacao) => situacao.emRisco),
    pedidos: metasDePedidos.every((pedidos) => pedidos !== null)
      ? {
          meta: metasDePedidos.reduce((total, pedidos) => total + pedidos.meta, 0),
          realizado: metasDePedidos.reduce((total, pedidos) => total + pedidos.realizado, 0),
        }
      : null,
  }
}

export function situacaoDasFiliais({
  filiais,
  metaDe,
  horariosDe,
  pedidos,
  agora,
}: {
  filiais: Filial[]
  metaDe: (filial: Filial) => Meta | undefined
  horariosDe: (filial: Filial) => HorarioFuncionamento[] | undefined
  pedidos: ComFilial<Pedido>[]
  agora: Date
}): SituacaoMeta | null {
  const situacoes = filiais.flatMap((filial) => {
    const meta = metaDe(filial)
    const horarios = horariosDe(filial)
    if (!meta || !horarios) return []
    const daFilial = pedidos.filter((pedido) => pedido.filialId === filial.id)
    return [situacaoDaMeta(meta, daFilial, horarios, agora)]
  })
  return somarSituacoes(situacoes)
}
