import type { Produto } from "./tipos"

export type Etiqueta = {
  preco: number
  precoAntigo?: number
  aPartirDe?: true
  porKg?: true
  detalhe?: string
}

function duracao(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return resto === 0 ? `${horas} h` : `${horas}h${String(resto).padStart(2, "0")}`
}

const UNIDADES: [RegExp, (numero: string) => string][] = [
  [/(\d+(?:[.,]\d+)?)\s?ml\b/i, (n) => `${n} ml`],
  [/(\d+(?:[.,]\d+)?)\s?(?:l|litros?)\b/i, (n) => `${n} L`],
  [/(\d+(?:[.,]\d+)?)\s?kg\b/i, (n) => `${n} kg`],
  [/(\d+(?:[.,]\d+)?)\s?g\b/i, (n) => `${n} g`],
  [/(\d+)\s?fatias\b/i, (n) => `${n} fatias`],
  [/(\d+)\s?unidades\b/i, (n) => `${n} unidades`],
]

function medidaDoTexto(produto: Produto): string | undefined {
  for (const texto of [produto.nome, produto.descricao]) {
    for (const [padrao, escrever] of UNIDADES) {
      const achado = texto.match(padrao)
      if (achado) return escrever(achado[1])
    }
  }
  return undefined
}

function detalheDoProduto(produto: Produto): string | undefined {
  return (
    produto.medicamento?.apresentacao ??
    (produto.duracaoMin ? duracao(produto.duracaoMin) : undefined) ??
    produto.medida ??
    medidaDoTexto(produto)
  )
}

function acrescimoObrigatorio(produto: Produto): number {
  return (produto.grupos ?? [])
    .filter((grupo) => grupo.obrigatorio && grupo.itens.length > 0)
    .reduce((soma, grupo) => soma + Math.min(...grupo.itens.map((item) => item.extra)), 0)
}

export function idsComDetalhe(produtos: Produto[]): Set<string> {
  const detalhes = produtos.map((produto) => detalheDoProduto(produto))
  const todosIguais = produtos.length > 1 && detalhes.every((detalhe) => detalhe === detalhes[0])
  if (todosIguais) return new Set()
  return new Set(produtos.filter((_, posicao) => detalhes[posicao]).map(({ id }) => id))
}

export function etiquetaDoProduto(produto: Produto, comDetalhe = true): Etiqueta {
  const acrescimo = acrescimoObrigatorio(produto)
  const etiqueta: Etiqueta = { preco: produto.preco + acrescimo }
  if (produto.precoOriginal) etiqueta.precoAntigo = produto.precoOriginal
  if (acrescimo > 0) etiqueta.aPartirDe = true
  if (produto.unidade === "kg") etiqueta.porKg = true
  const detalhe = comDetalhe ? detalheDoProduto(produto) : undefined
  if (detalhe) etiqueta.detalhe = detalhe
  return etiqueta
}
