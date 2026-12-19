import type { Categoria, Produto } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { categoriasUnicas } from "./cardapio"
import { type SituacaoEstoque, situacaoEstoque } from "./estoque"
import { normalizar } from "./filtro-pedidos"

export type SituacaoDoProduto = SituacaoEstoque | "sem-controle"
export type FiltrosEstoque = {
  busca?: string
  situacoes?: readonly SituacaoDoProduto[]
  categorias?: readonly string[]
}
export type LinhaDoEstoque = { produto: Produto; categoria: string; situacao: SituacaoDoProduto }

export const SITUACOES_DO_ESTOQUE: readonly SituacaoDoProduto[] = [
  "negativo",
  "zerado",
  "baixo",
  "ok",
  "sem-controle",
]

const ROTULO_DA_SITUACAO: Record<SituacaoDoProduto, string> = {
  negativo: "Negativo",
  zerado: "Zerado",
  baixo: "Baixo",
  ok: "OK",
  "sem-controle": "Sem controle",
}

export const situacaoDoProduto = (produto: Produto): SituacaoDoProduto =>
  produto.estoque?.controlar ? situacaoEstoque(produto.estoque) : "sem-controle"

const urgencia = (situacao: SituacaoDoProduto) => SITUACOES_DO_ESTOQUE.indexOf(situacao)

const naSituacao =
  (situacoes: readonly SituacaoDoProduto[] | undefined) => (situacao: SituacaoDoProduto) =>
    situacoes?.length ? situacoes.includes(situacao) : situacao !== "sem-controle"

const todas = () => true

export function filtrarEstoque(
  produtos: readonly Produto[],
  categorias: readonly Categoria[],
  filtros: FiltrosEstoque,
): LinhaDoEstoque[] {
  return linhasDoEstoque(produtos, categorias, filtros, naSituacao(filtros.situacoes))
}

function linhasDoEstoque(
  produtos: readonly Produto[],
  categorias: readonly Categoria[],
  { busca = "", categorias: escolhidas }: FiltrosEstoque,
  aceita: (situacao: SituacaoDoProduto) => boolean,
): LinhaDoEstoque[] {
  const nomes = new Map(categorias.map((categoria) => [categoria.id, categoria.nome]))
  const termo = normalizar(busca).trim()
  return produtos
    .map((produto) => ({
      produto,
      categoria: nomes.get(produto.categoriaId) ?? "",
      situacao: situacaoDoProduto(produto),
    }))
    .filter(
      (linha) =>
        aceita(linha.situacao) &&
        (!escolhidas?.length || escolhidas.includes(linha.produto.categoriaId)) &&
        (!termo || normalizar(linha.produto.nome).includes(termo)),
    )
    .toSorted(
      (a, b) =>
        urgencia(a.situacao) - urgencia(b.situacao) ||
        a.produto.nome.localeCompare(b.produto.nome, "pt-BR"),
    )
}

export function camposDosFiltrosDoEstoque(
  produtos: readonly Produto[],
  categorias: readonly Categoria[],
  filtros: FiltrosEstoque,
): [CampoDeFiltro, CampoDeFiltro] {
  const semSituacao = linhasDoEstoque(produtos, categorias, filtros, todas)
  const semCategoria = filtrarEstoque(produtos, categorias, { ...filtros, categorias: undefined })
  return [
    {
      id: "situacao",
      titulo: "Situação",
      opcoes: SITUACOES_DO_ESTOQUE.map((situacao) => ({
        valor: situacao,
        rotulo: ROTULO_DA_SITUACAO[situacao],
        quantidade: semSituacao.filter((linha) => linha.situacao === situacao).length,
      })),
    },
    {
      id: "categoria",
      titulo: "Categoria",
      opcoes: categoriasUnicas(categorias).map((categoria) => ({
        valor: categoria.id,
        rotulo: categoria.nome,
        quantidade: semCategoria.filter((linha) => linha.produto.categoriaId === categoria.id)
          .length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DO_ESTOQUE: readonly VisaoDeFiltros[] = [
  {
    id: "pedem-atencao",
    nome: "Pedem atenção",
    valores: { situacao: ["negativo", "zerado", "baixo"] },
  },
  { id: "zerados", nome: "Zerados e negativos", valores: { situacao: ["negativo", "zerado"] } },
  { id: "sem-controle", nome: "Sem controle", valores: { situacao: ["sem-controle"] } },
]
