import type { MovimentoControlado, Produto } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { normalizar } from "./filtro-pedidos"

export type TipoDeMovimento = MovimentoControlado["tipo"]
export type FiltrosControlados = {
  busca?: string
  tipos?: readonly TipoDeMovimento[]
  listas?: readonly string[]
}

export const TIPOS_DE_MOVIMENTO: readonly TipoDeMovimento[] = ["entrada", "saida", "perda"]

const ROTULO_DO_MOVIMENTO: Record<TipoDeMovimento, string> = {
  entrada: "Entrada",
  saida: "Saída",
  perda: "Perda",
}

export function filtrarMovimentos(
  movimentos: readonly MovimentoControlado[],
  produtos: readonly Produto[],
  { busca = "", tipos, listas }: FiltrosControlados,
): MovimentoControlado[] {
  const porId = new Map(produtos.map((produto) => [produto.id, produto]))
  const termo = normalizar(busca).trim()
  return movimentos.filter((movimento) => {
    const produto = porId.get(movimento.produtoId)
    const lista = produto?.medicamento?.lista
    const texto = [
      produto?.nome,
      movimento.documento,
      movimento.paciente,
      movimento.prescritor,
    ].join(" ")
    return (
      (!tipos?.length || tipos.includes(movimento.tipo)) &&
      (!listas?.length || (lista !== undefined && listas.includes(lista))) &&
      (!termo || normalizar(texto).includes(termo))
    )
  })
}

export function camposDosFiltrosDeControlados(
  movimentos: readonly MovimentoControlado[],
  produtos: readonly Produto[],
  filtros: FiltrosControlados,
): [CampoDeFiltro, CampoDeFiltro] {
  const semTipo = filtrarMovimentos(movimentos, produtos, { ...filtros, tipos: undefined })
  const semLista = filtrarMovimentos(movimentos, produtos, { ...filtros, listas: undefined })
  const listaDe = new Map(produtos.map((produto) => [produto.id, produto.medicamento?.lista]))
  const listas = [
    ...new Set(produtos.flatMap((produto) => produto.medicamento?.lista ?? [])),
  ].toSorted((a, b) => a.localeCompare(b, "pt-BR"))
  return [
    {
      id: "movimento",
      titulo: "Movimento",
      opcoes: TIPOS_DE_MOVIMENTO.map((tipo) => ({
        valor: tipo,
        rotulo: ROTULO_DO_MOVIMENTO[tipo],
        quantidade: semTipo.filter((movimento) => movimento.tipo === tipo).length,
      })),
    },
    {
      id: "lista",
      titulo: "Lista",
      opcoes: listas.map((lista) => ({
        valor: lista,
        rotulo: `Lista ${lista}`,
        quantidade: semLista.filter((movimento) => listaDe.get(movimento.produtoId) === lista)
          .length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DE_CONTROLADOS: readonly VisaoDeFiltros[] = [
  { id: "saidas", nome: "Saídas", valores: { movimento: ["saida"] } },
  { id: "perdas", nome: "Perdas", valores: { movimento: ["perda"] } },
]
