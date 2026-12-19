import type { Lote, Produto } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import type { situacaoDoLote, ValidadeLote } from "./farmacia"
import { normalizar } from "./filtro-pedidos"

export type ReposicaoLote = "baixo"
export type LinhaDoLote = {
  lote: Lote
  produto: Produto | undefined
  situacao: ReturnType<typeof situacaoDoLote>
}
export type FiltrosValidade = {
  busca?: string
  validades?: readonly ValidadeLote[]
  reposicao?: readonly ReposicaoLote[]
}

export const VALIDADES_DO_LOTE: readonly ValidadeLote[] = [
  "vencido",
  "vence-em-30",
  "vence-em-90",
  "em-dia",
]
export const REPOSICOES_DO_LOTE: readonly ReposicaoLote[] = ["baixo"]

const ROTULO_DA_VALIDADE: Record<ValidadeLote, string> = {
  vencido: "Vencidos",
  "vence-em-30": "Vencem em 30 dias",
  "vence-em-90": "Vencem em 90 dias",
  "em-dia": "Em dia",
}
const ROTULO_DA_REPOSICAO: Record<ReposicaoLote, string> = { baixo: "Estoque baixo" }

export function filtrarLotes<L extends LinhaDoLote>(
  linhas: readonly L[],
  { busca = "", validades, reposicao }: FiltrosValidade,
): L[] {
  const termo = normalizar(busca).trim()
  return linhas.filter(
    ({ lote, produto, situacao }) =>
      (!validades?.length || validades.includes(situacao.validade)) &&
      (!reposicao?.length || situacao.estoqueBaixo) &&
      (!termo || normalizar(`${produto?.nome ?? ""} ${lote.codigo}`).includes(termo)),
  )
}

export function camposDosFiltrosDaValidade(
  linhas: readonly LinhaDoLote[],
  filtros: FiltrosValidade,
): [CampoDeFiltro, CampoDeFiltro] {
  const semValidade = filtrarLotes(linhas, { ...filtros, validades: undefined })
  const semReposicao = filtrarLotes(linhas, { ...filtros, reposicao: undefined })
  return [
    {
      id: "validade",
      titulo: "Validade",
      opcoes: VALIDADES_DO_LOTE.map((validade) => ({
        valor: validade,
        rotulo: ROTULO_DA_VALIDADE[validade],
        quantidade: semValidade.filter((linha) => linha.situacao.validade === validade).length,
      })),
    },
    {
      id: "reposicao",
      titulo: "Reposição",
      opcoes: REPOSICOES_DO_LOTE.map((valor) => ({
        valor,
        rotulo: ROTULO_DA_REPOSICAO[valor],
        quantidade: semReposicao.filter((linha) => linha.situacao.estoqueBaixo).length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DA_VALIDADE: readonly VisaoDeFiltros[] = [
  ...(["vencido", "vence-em-30", "vence-em-90"] as const).map((validade) => ({
    id: validade,
    nome: ROTULO_DA_VALIDADE[validade],
    valores: { validade: [validade] },
  })),
  { id: "baixo", nome: ROTULO_DA_REPOSICAO.baixo, valores: { reposicao: ["baixo"] } },
]
