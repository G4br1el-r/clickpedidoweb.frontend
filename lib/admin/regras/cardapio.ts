import { arrayMove } from "@dnd-kit/sortable"
import type { Categoria, GrupoOpcao, ItemOpcao, Produto } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { normalizar } from "./filtro-pedidos"

export type SituacaoProduto =
  | "disponiveis"
  | "esgotados"
  | "ocultos"
  | "destaques"
  | "ofertas"
  | "sem-foto"
  | "sem-descricao"
export type FiltrosCardapio = {
  busca?: string
  categorias?: readonly string[]
  situacoes?: readonly SituacaoProduto[]
}
export type GerarId = () => string

const NOME_MAXIMO = 80

/** Desconto da oferta em %, ou `null` quando não há oferta de verdade. */
export function percentualOferta(produto: Produto): number | null {
  if (!produto.oferta || !produto.precoOriginal || produto.precoOriginal <= produto.preco)
    return null
  return Math.round((1 - produto.preco / produto.precoOriginal) * 100)
}

const NA_SITUACAO: Record<SituacaoProduto, (produto: Produto) => boolean> = {
  disponiveis: (produto) => produto.disponivel && produto.ativo,
  esgotados: (produto) => !produto.disponivel,
  ocultos: (produto) => !produto.ativo,
  destaques: (produto) => produto.destaque,
  ofertas: (produto) => percentualOferta(produto) !== null,
  "sem-foto": (produto) => !produto.imagem,
  "sem-descricao": (produto) => !produto.descricao.trim(),
}

const ROTULO_DA_SITUACAO: Record<SituacaoProduto, string> = {
  disponiveis: "Disponíveis",
  esgotados: "Esgotados",
  ocultos: "Ocultos",
  destaques: "Destaques",
  ofertas: "Em oferta",
  "sem-foto": "Sem foto",
  "sem-descricao": "Sem descrição",
}

export const SITUACOES_DO_PRODUTO = Object.keys(NA_SITUACAO) as SituacaoProduto[]

export function filtrarProdutos(
  produtos: readonly Produto[],
  { busca = "", categorias, situacoes }: FiltrosCardapio,
) {
  const termo = normalizar(busca).trim()
  return produtos.filter(
    (produto) =>
      (!categorias?.length || categorias.includes(produto.categoriaId)) &&
      (!situacoes?.length || situacoes.some((situacao) => NA_SITUACAO[situacao](produto))) &&
      (!termo || normalizar(`${produto.nome} ${produto.descricao}`).includes(termo)),
  )
}

export function categoriasUnicas(categorias: readonly Categoria[]): Categoria[] {
  const vistas = new Set<string>()
  return categorias.filter((categoria) => {
    if (vistas.has(categoria.id)) return false
    vistas.add(categoria.id)
    return true
  })
}

export function camposDosFiltrosDoCardapio(
  produtos: readonly Produto[],
  categorias: readonly Categoria[],
  filtros: FiltrosCardapio,
): [CampoDeFiltro, CampoDeFiltro] {
  const semSituacao = filtrarProdutos(produtos, { ...filtros, situacoes: undefined })
  const semCategoria = filtrarProdutos(produtos, { ...filtros, categorias: undefined })
  return [
    {
      id: "situacao",
      titulo: "Situação",
      opcoes: SITUACOES_DO_PRODUTO.map((situacao) => ({
        valor: situacao,
        rotulo: ROTULO_DA_SITUACAO[situacao],
        quantidade: semSituacao.filter(NA_SITUACAO[situacao]).length,
      })),
    },
    {
      id: "categoria",
      titulo: "Categoria",
      opcoes: categoriasUnicas(categorias).map((categoria) => ({
        valor: categoria.id,
        rotulo: categoria.nome,
        quantidade: semCategoria.filter((produto) => produto.categoriaId === categoria.id).length,
      })),
    },
  ]
}

const VISOES_DE_SITUACAO: readonly SituacaoProduto[] = [
  "esgotados",
  "ocultos",
  "ofertas",
  "destaques",
  "sem-foto",
  "sem-descricao",
]

export const VISOES_PRONTAS_DO_CARDAPIO: readonly VisaoDeFiltros[] = VISOES_DE_SITUACAO.map(
  (situacao) => ({
    id: situacao,
    nome: ROTULO_DA_SITUACAO[situacao],
    valores: { situacao: [situacao] },
  }),
)

/** Grupos de opções com ids novos: a cópia não divide nada com o original. */
function copiarGrupos(grupos: GrupoOpcao[], gerarId: GerarId): GrupoOpcao[] {
  return grupos.map((grupo) => ({
    ...grupo,
    id: gerarId(),
    itens: grupo.itens.map((item) => ({ ...item, id: gerarId() })),
  }))
}

export function copiarProduto(produto: Produto, gerarId: GerarId): Produto {
  const sufixo = " (Cópia)"
  return {
    ...produto,
    id: gerarId(),
    nome: `${produto.nome.slice(0, NOME_MAXIMO - sufixo.length)}${sufixo}`,
    grupos: copiarGrupos(produto.grupos, gerarId),
  }
}

/** Os outros produtos da mesma categoria passam a ter as opções do produto de origem. */
export function replicarOpcoes(produtos: Produto[], origemId: string, gerarId: GerarId): Produto[] {
  const origem = produtos.find((produto) => produto.id === origemId)
  if (!origem) return produtos
  return produtos.map((produto) =>
    produto.id !== origem.id && produto.categoriaId === origem.categoriaId
      ? { ...produto, grupos: copiarGrupos(origem.grupos, gerarId) }
      : produto,
  )
}

/** Move um item para o lugar de outro (arrastando ou pelo teclado) e renumera a ordem. */
export function reordenar<T extends { id: string; ordem: number }>(
  itens: T[],
  de: string,
  para: string,
): T[] {
  const ordenados = itens.toSorted((a, b) => a.ordem - b.ordem)
  const origem = ordenados.findIndex((item) => item.id === de)
  const destino = ordenados.findIndex((item) => item.id === para)
  if (origem < 0 || destino < 0) return ordenados
  return arrayMove(ordenados, origem, destino).map((item, indice) => ({
    ...item,
    ordem: indice + 1,
  }))
}

const vendavel = (produto: Produto) => produto.ativo && produto.disponivel

/** Troca cada opção ligada ao produto `produtoId`, em todos os combos. */
function mudarOpcoesDe(
  produtos: Produto[],
  produtoId: string,
  mudar: (item: ItemOpcao) => ItemOpcao,
): Produto[] {
  return produtos.map((produto) => {
    const ligado = produto.grupos.some((grupo) =>
      grupo.itens.some((item) => item.produtoId === produtoId),
    )
    if (!ligado) return produto
    return {
      ...produto,
      grupos: produto.grupos.map((grupo) => ({
        ...grupo,
        itens: grupo.itens.map((item) => (item.produtoId === produtoId ? mudar(item) : item)),
      })),
    }
  })
}

/**
 * Combos que se ajustam sozinhos: toda opção ligada ao produto acompanha o nome dele.
 * O `ativo` da opção só muda quando o produto passa a estar (ou deixa de estar) no
 * cardápio e disponível, comparado com o `anterior`; assim a opção desligada à mão no
 * combo continua desligada quando o produto é salvo por outro motivo. Sem `anterior`
 * (produto novo), a opção segue o produto.
 */
export function sincronizarOpcoes(
  produtos: Produto[],
  alterado: Produto,
  anterior?: Produto,
): Produto[] {
  const ativa = vendavel(alterado)
  const mudou = !anterior || vendavel(anterior) !== ativa
  return mudarOpcoesDe(produtos, alterado.id, (item) => ({
    ...item,
    nome: alterado.nome,
    ...(mudou ? { ativo: ativa } : {}),
  }))
}

/** Produto excluído: as opções ligadas a ele ficam desligadas e sem a ligação. */
export function soltarOpcoesDe(produtos: Produto[], produtoId: string): Produto[] {
  return mudarOpcoesDe(produtos, produtoId, ({ produtoId: _, ...item }) => ({
    ...item,
    ativo: false,
  }))
}

/** Opção nova já ligada ao produto, com o nome e o preço de balcão (ou o do cardápio). */
export function opcaoDoProduto(produto: Produto, ordem: number, gerarId: GerarId): ItemOpcao {
  return {
    id: gerarId(),
    nome: produto.nome,
    precoAdicional: produto.precoBalcao ?? produto.preco,
    ordem,
    ativo: produto.ativo && produto.disponivel,
    produtoId: produto.id,
  }
}

export const ORDENS_DO_CARDAPIO = [
  "cardapio",
  "nome",
  "menor-preco",
  "maior-preco",
  "menor-margem",
] as const

export type OrdemDoCardapio = (typeof ORDENS_DO_CARDAPIO)[number]

const margem = (produto: Produto) =>
  produto.custo === undefined
    ? Number.POSITIVE_INFINITY
    : (produto.preco - produto.custo) / produto.preco

const COMPARAR: Record<OrdemDoCardapio, (a: Produto, b: Produto) => number> = {
  cardapio: (a, b) => a.ordem - b.ordem,
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
  "menor-preco": (a, b) => a.preco - b.preco,
  "maior-preco": (a, b) => b.preco - a.preco,
  "menor-margem": (a, b) => margem(a) - margem(b),
}

export function ordenarProdutos(produtos: readonly Produto[], ordem: OrdemDoCardapio): Produto[] {
  return [...produtos].sort(COMPARAR[ordem])
}
