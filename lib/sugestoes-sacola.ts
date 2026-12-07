import { comoVender } from "./farmacia"
import type { ItemSacola } from "./sacola"
import type { Categoria, Produto } from "./tipos"

export const QUANTIDADE_SUGESTOES = 2

function seAdicionaDireto(produto: Produto): boolean {
  if (produto.unidade === "kg") return false
  if (produto.grupos?.some((grupo) => grupo.obrigatorio)) return false
  if (produto.medicamento && comoVender(produto.medicamento) === "so-balcao") return false
  return true
}

export function completaOMinimo(preco: number, falta: number): boolean {
  return falta > 0 && preco >= falta
}

export function sugerirAdicionais(
  categorias: Categoria[],
  itens: Pick<ItemSacola, "produtoId">[],
  quantidade = QUANTIDADE_SUGESTOES,
  falta = 0,
): Produto[] {
  const naSacola = new Set(itens.map(({ produtoId }) => produtoId))
  const candidatos = categorias
    .flatMap((categoria) => categoria.produtos)
    .filter((produto) => !naSacola.has(produto.id) && seAdicionaDireto(produto))
  const maisBaratosPrimeiro = [...candidatos].sort((a, b) => a.preco - b.preco)
  if (falta <= 0) return maisBaratosPrimeiro.slice(0, quantidade)
  const fecham = maisBaratosPrimeiro.filter(({ preco }) => completaOMinimo(preco, falta))
  const demais = maisBaratosPrimeiro.filter(({ preco }) => !completaOMinimo(preco, falta)).reverse()
  return [...fecham, ...demais].slice(0, quantidade)
}

export const QUANTIDADE_CATEGORIAS_SUGERIDAS = 3

export function categoriasSugeridas(
  categorias: Categoria[],
  quantidade = QUANTIDADE_CATEGORIAS_SUGERIDAS,
): Categoria[] {
  return [...categorias].sort((a, b) => b.produtos.length - a.produtos.length).slice(0, quantidade)
}
