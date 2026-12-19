const MS_POR_SEGUNDO = 1000
const ESCALA_MINIMA = 0.4
const UMA_PAGINA = 1
const PRIMEIRA_PAGINA = 0

export type VisaoDosPedidos = "cards" | "tabela"
export type ModoDeRolagem = "rolar" | "paginar" | "junto"

export const SEGUNDOS_DOS_PRONTOS_PADRAO = 90
export const SEGUNDOS_PRONTO_NUNCA_SAI = 0
export const OPCOES_DE_SEGUNDOS_DOS_PRONTOS = [30, 60, 90, 120, 180, SEGUNDOS_PRONTO_NUNCA_SAI]
export const SEGUNDOS_PARA_PASSAR_SOZINHO = 15

export function maisAntigoPrimeiro<T>(itens: T[], chegada: (item: T) => number): T[] {
  return [...itens].sort((a, b) => chegada(a) - chegada(b))
}

export function paginar<T>(itens: T[], porPagina: number, pagina: number) {
  const tamanho = Math.max(UMA_PAGINA, porPagina)
  const total = Math.max(UMA_PAGINA, Math.ceil(itens.length / tamanho))
  const atual = Math.min(Math.max(PRIMEIRA_PAGINA, pagina), total - UMA_PAGINA)
  return {
    itens: itens.slice(atual * tamanho, (atual + UMA_PAGINA) * tamanho),
    pagina: atual,
    total,
  }
}

export function cortarEmPaginas(
  alturas: number[],
  disponivel: number,
  cabecalho: number,
  folga: number,
): number[] {
  const paginas: number[] = []
  let usado = cabecalho
  let quantos = 0
  for (const altura of alturas) {
    const acrescimo = altura + (quantos > 0 ? folga : 0)
    if (quantos > 0 && usado + acrescimo > disponivel) {
      paginas.push(quantos)
      usado = cabecalho
      quantos = 0
    }
    usado += altura + (quantos > 0 ? folga : 0)
    quantos += UMA_PAGINA
  }
  if (quantos > 0) paginas.push(quantos)
  return paginas
}

export function contarItensDasPaginas(
  linhasPorPagina: number[],
  itensPorLinha: number[],
): number[] {
  let linha = 0
  return linhasPorPagina.map((linhas) => {
    const itens = itensPorLinha
      .slice(linha, linha + linhas)
      .reduce((soma, quantos) => soma + quantos, 0)
    linha += linhas
    return itens
  })
}

export function cortesUniformes(total: number, porPagina: number): number[] {
  const tamanho = Math.max(UMA_PAGINA, porPagina)
  const paginas = Math.ceil(total / tamanho)
  return Array.from({ length: paginas }, (_, indice) => Math.min(tamanho, total - indice * tamanho))
}

export function fatiaPorCortes<T>(itens: T[], cortes: number[], pagina: number): T[] {
  const inicio = cortes.slice(PRIMEIRA_PAGINA, pagina).reduce((soma, quantos) => soma + quantos, 0)
  return itens.slice(inicio, inicio + (cortes[pagina] ?? 0))
}

export function totalDePaginas(cortesPorLista: number[][]): number {
  return Math.max(UMA_PAGINA, ...cortesPorLista.map((cortes) => cortes.length))
}

export function escalaParaCaber(alturaDisponivel: number, alturaDoConteudo: number): number {
  if (alturaDisponivel <= 0 || alturaDoConteudo <= 0) return 1
  return Math.min(1, Math.max(ESCALA_MINIMA, alturaDisponivel / alturaDoConteudo))
}

export function segundosParaSair(prontoEm: string, agora: Date, segundos: number): number {
  const passados = (agora.getTime() - Date.parse(prontoEm)) / MS_POR_SEGUNDO
  return Math.max(0, Math.ceil(segundos - passados))
}

export const prontoAindaNaTela = (prontoEm: string, agora: Date, segundos: number) =>
  segundos === SEGUNDOS_PRONTO_NUNCA_SAI || segundosParaSair(prontoEm, agora, segundos) > 0
