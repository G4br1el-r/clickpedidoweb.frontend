import type { Pedido } from "@/lib/admin/dados/tipos"
import { ehValido, soma, ticket } from "@/lib/admin/regras/dashboard/comum"
import type { ComFilial, Filial, FilialId } from "./tipos"

const PERCENTUAL_TOTAL = 100

export type LinhaPorFilial = {
  filialId: FilialId
  nome: string
  pedidos: number
  faturamento: number
  ticket: number
  percentual: number
}

export function porFilial(pedidos: ComFilial<Pedido>[], filiais: Filial[]): LinhaPorFilial[] {
  const validos = pedidos.filter(ehValido)
  const totalGeral = soma(validos)

  return filiais
    .map((filial) => {
      const daFilial = validos.filter((pedido) => pedido.filialId === filial.id)
      const faturamento = soma(daFilial)
      return {
        filialId: filial.id,
        nome: filial.nome,
        pedidos: daFilial.length,
        faturamento,
        ticket: ticket(daFilial),
        percentual: totalGeral ? (faturamento / totalGeral) * PERCENTUAL_TOTAL : 0,
      }
    })
    .sort((a, b) => b.faturamento - a.faturamento || b.pedidos - a.pedidos)
}
