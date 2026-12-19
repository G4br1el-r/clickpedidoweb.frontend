import type { Bairro } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { normalizar } from "./filtro-pedidos"

export type SituacaoBairro = "ativos" | "inativos" | "sem-taxa"
export type FiltrosBairros = {
  busca?: string
  cidades?: readonly string[]
  situacoes?: readonly SituacaoBairro[]
}

const NA_SITUACAO: Record<SituacaoBairro, (bairro: Bairro) => boolean> = {
  ativos: (bairro) => bairro.ativo,
  inativos: (bairro) => !bairro.ativo,
  "sem-taxa": (bairro) => bairro.taxa === 0,
}

const ROTULO_DA_SITUACAO: Record<SituacaoBairro, string> = {
  ativos: "Ativos",
  inativos: "Inativos",
  "sem-taxa": "Sem taxa",
}

export const SITUACOES_DO_BAIRRO = Object.keys(NA_SITUACAO) as SituacaoBairro[]

export function filtrarBairros<B extends Bairro>(
  bairros: readonly B[],
  { busca = "", cidades, situacoes }: FiltrosBairros,
): B[] {
  const termo = normalizar(busca).trim()
  return bairros.filter(
    (bairro) =>
      (!cidades?.length || cidades.includes(bairro.cidade)) &&
      (!situacoes?.length || situacoes.some((situacao) => NA_SITUACAO[situacao](bairro))) &&
      (!termo || normalizar(bairro.nome).includes(termo)),
  )
}

export function camposDosFiltrosDeBairros(
  bairros: readonly Bairro[],
  filtros: FiltrosBairros,
): [CampoDeFiltro, CampoDeFiltro] {
  const semSituacao = filtrarBairros(bairros, { ...filtros, situacoes: undefined })
  const semCidade = filtrarBairros(bairros, { ...filtros, cidades: undefined })
  const cidades = [...new Set(bairros.map((bairro) => bairro.cidade))].toSorted((a, b) =>
    a.localeCompare(b, "pt-BR"),
  )
  return [
    {
      id: "situacao",
      titulo: "Situação",
      opcoes: SITUACOES_DO_BAIRRO.map((situacao) => ({
        valor: situacao,
        rotulo: ROTULO_DA_SITUACAO[situacao],
        quantidade: semSituacao.filter(NA_SITUACAO[situacao]).length,
      })),
    },
    {
      id: "cidade",
      titulo: "Cidade",
      opcoes: cidades.map((cidade) => ({
        valor: cidade,
        rotulo: cidade,
        quantidade: semCidade.filter((bairro) => bairro.cidade === cidade).length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DE_BAIRROS: readonly VisaoDeFiltros[] = [
  { id: "sem-taxa", nome: "Sem taxa", valores: { situacao: ["sem-taxa"] } },
  { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
]
