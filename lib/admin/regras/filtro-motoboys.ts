import { somenteDigitos } from "@/lib/checkout"
import type { Motoboy, Pedido } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { normalizar } from "./filtro-pedidos"

export type SituacaoMotoboy = "ativos" | "inativos"
export type AgoraMotoboy = "livres" | "em-rota"
export type FiltrosMotoboys = {
  busca?: string
  situacoes?: readonly SituacaoMotoboy[]
  agora?: readonly AgoraMotoboy[]
}

export const SITUACOES_DO_MOTOBOY: readonly SituacaoMotoboy[] = ["ativos", "inativos"]
export const AGORA_DO_MOTOBOY: readonly AgoraMotoboy[] = ["livres", "em-rota"]

const ROTULO: Record<SituacaoMotoboy | AgoraMotoboy, string> = {
  ativos: "Ativos",
  inativos: "Inativos",
  livres: "Livres",
  "em-rota": "Em rota",
}

const situacaoDe = (motoboy: Motoboy): SituacaoMotoboy => (motoboy.ativo ? "ativos" : "inativos")

export function motoboysEmRota(pedidos: readonly Pedido[]): Set<string> {
  return new Set(
    pedidos.flatMap((pedido) =>
      pedido.tipo === "entrega" && pedido.status === "saiu-para-entrega" && pedido.motoboyId
        ? [pedido.motoboyId]
        : [],
    ),
  )
}

export function filtrarMotoboys<M extends Motoboy>(
  motoboys: readonly M[],
  emRota: ReadonlySet<string>,
  { busca = "", situacoes, agora }: FiltrosMotoboys,
): M[] {
  const termo = normalizar(busca).trim()
  const digitos = somenteDigitos(busca)
  const agoraDe = (motoboy: Motoboy): AgoraMotoboy =>
    emRota.has(motoboy.id) ? "em-rota" : "livres"
  return motoboys.filter(
    (motoboy) =>
      (!situacoes?.length || situacoes.includes(situacaoDe(motoboy))) &&
      (!agora?.length || agora.includes(agoraDe(motoboy))) &&
      (!termo ||
        normalizar(motoboy.nome).includes(termo) ||
        (digitos !== "" && motoboy.telefone.includes(digitos))),
  )
}

export function camposDosFiltrosDeMotoboys(
  motoboys: readonly Motoboy[],
  emRota: ReadonlySet<string>,
  filtros: FiltrosMotoboys,
): [CampoDeFiltro, CampoDeFiltro] {
  const semSituacao = filtrarMotoboys(motoboys, emRota, { ...filtros, situacoes: undefined })
  const semAgora = filtrarMotoboys(motoboys, emRota, { ...filtros, agora: undefined })
  return [
    {
      id: "situacao",
      titulo: "Situação",
      opcoes: SITUACOES_DO_MOTOBOY.map((situacao) => ({
        valor: situacao,
        rotulo: ROTULO[situacao],
        quantidade: semSituacao.filter((motoboy) => situacaoDe(motoboy) === situacao).length,
      })),
    },
    {
      id: "agora",
      titulo: "Agora",
      opcoes: AGORA_DO_MOTOBOY.map((valor) => ({
        valor,
        rotulo: ROTULO[valor],
        quantidade: semAgora.filter((motoboy) => emRota.has(motoboy.id) === (valor === "em-rota"))
          .length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DE_MOTOBOYS: readonly VisaoDeFiltros[] = [
  {
    id: "livres-agora",
    nome: "Livres agora",
    valores: { situacao: ["ativos"], agora: ["livres"] },
  },
  { id: "em-rota", nome: "Em rota", valores: { agora: ["em-rota"] } },
  { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
]
