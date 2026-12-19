import type { GrupoOpcao, Produto } from "../dados/tipos"
import { type SegmentoPainelId, temRecurso } from "../segmentos-painel"
import { reais } from "./dashboard/comum"

export type Escolhas = Record<string, string[]>

export type ItemVenda = {
  chave: string
  produtoId: string | null
  nome: string
  quantidade: number
  precoUnitario: number
  opcoes: string[]
  observacao?: string
  pesoGramas?: number
}

export const QUANTIDADE_MAXIMA_NA_LINHA = 999
export const TAMANHO_MAXIMO_DO_NOME_AVULSO = 80
export const TAMANHO_MAXIMO_DA_OBSERVACAO = 140
export const PESO_MAXIMO_NA_BALANCA_GRAMAS = 30_000

export type Desconto = { modo: "reais" | "porcento"; valor: number }

const plural = (quantidade: number) => (quantidade === 1 ? "opção" : "opções")
const ativos = (grupos: GrupoOpcao[]) =>
  grupos.filter((grupo) => grupo.ativo).toSorted((a, b) => a.ordem - b.ordem)

export function precoDeBalcao(produto: Produto, segmento: SegmentoPainelId): number {
  return temRecurso(segmento, "precoBalcao") && (produto.precoBalcao ?? 0) > 0
    ? (produto.precoBalcao as number)
    : produto.preco
}

export function precoComOpcoes(base: number, grupos: GrupoOpcao[], escolhas: Escolhas): number {
  let total = base
  for (const grupo of ativos(grupos)) {
    const precos = grupo.itens
      .filter((item) => item.ativo && escolhas[grupo.id]?.includes(item.id))
      .map((item) => item.precoAdicional)
      .toSorted((a, b) => a - b)
    total += precos.slice(grupo.gratisAte).reduce((soma, preco) => soma + preco, 0)
  }
  return reais(total)
}

export function errosDasEscolhas(grupos: GrupoOpcao[], escolhas: Escolhas): Record<string, string> {
  const erros: Record<string, string> = {}
  for (const grupo of ativos(grupos)) {
    const marcados = escolhas[grupo.id]?.length ?? 0
    if (marcados < grupo.minimo) {
      erros[grupo.id] =
        grupo.minimo === grupo.maximo
          ? `Escolha ${grupo.minimo} ${plural(grupo.minimo)}.`
          : `Escolha pelo menos ${grupo.minimo} ${plural(grupo.minimo)}.`
    } else if (marcados > grupo.maximo) {
      erros[grupo.id] = `No máximo ${grupo.maximo} ${plural(grupo.maximo)}.`
    }
  }
  return erros
}

export function resumoDasOpcoes(grupos: GrupoOpcao[], escolhas: Escolhas): string[] {
  return ativos(grupos).flatMap((grupo) => {
    const nomes = grupo.itens
      .filter((item) => escolhas[grupo.id]?.includes(item.id))
      .toSorted((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"))
      .map((item) => item.nome)
    return nomes.length > 0 ? [`${grupo.nome}: ${nomes.join(", ")}`] : []
  })
}

const chaveDe = (item: Omit<ItemVenda, "chave">) =>
  [
    item.produtoId ?? `avulso:${item.nome}`,
    item.opcoes.join(";"),
    item.observacao ?? "",
    item.precoUnitario,
  ].join("|")

export function adicionarItem(itens: ItemVenda[], novo: Omit<ItemVenda, "chave">): ItemVenda[]
export function adicionarItem<T extends ItemVenda>(itens: T[], novo: Omit<T, "chave">): T[]
export function adicionarItem(itens: ItemVenda[], novo: Omit<ItemVenda, "chave">): ItemVenda[] {
  const chave = chaveDe(novo)
  const existente = itens.find((item) => item.chave === chave)
  if (existente) {
    return itens.map((item) =>
      item.chave === chave ? { ...item, quantidade: item.quantidade + novo.quantidade } : item,
    )
  }
  return [...itens, { ...novo, chave }]
}

export function totaisDaVenda(itens: ItemVenda[], desconto: Desconto) {
  const subtotal = reais(
    itens.reduce((soma, item) => soma + item.precoUnitario * item.quantidade, 0),
  )
  const valor = Number.isFinite(desconto.valor) ? Math.max(desconto.valor, 0) : 0
  const pedido = desconto.modo === "porcento" ? (subtotal * Math.min(valor, 100)) / 100 : valor
  const valorDesconto = reais(Math.min(pedido, subtotal))
  return {
    quantidade: itens.reduce((soma, item) => soma + item.quantidade, 0),
    subtotal,
    desconto: valorDesconto,
    total: reais(subtotal - valorDesconto),
  }
}

export function troco(total: number, recebido: number) {
  return {
    troco: reais(Math.max(recebido - total, 0)),
    falta: reais(Math.max(total - recebido, 0)),
  }
}

export function descontoPassaDoSubtotal(subtotal: number, desconto: Desconto): boolean {
  return desconto.modo === "porcento" ? desconto.valor > 100 : desconto.valor > subtotal
}

export function bloqueioDaVenda(venda: {
  itens: ItemVenda[]
  desconto: Desconto
  pagamento: string | null
  recebido: number | undefined
}): string | null {
  if (venda.itens.length === 0) return "Inclua um item."
  const { subtotal, total } = totaisDaVenda(venda.itens, venda.desconto)
  if (descontoPassaDoSubtotal(subtotal, venda.desconto)) return "O desconto passa do subtotal."
  if (!venda.pagamento) return "Escolha a forma de pagamento."
  if (venda.pagamento === "dinheiro" && (venda.recebido ?? total) < total) return "Falta dinheiro."
  return null
}

export type TeclaDoPeso =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "apagar"
  | "limpar"

const BASE_DECIMAL = 10
const GRAMAS_POR_QUILO = 1000
const CASAS_DO_VISOR = 3

export function digitarPeso(gramas: number, tecla: TeclaDoPeso): number {
  if (tecla === "limpar") return 0
  if (tecla === "apagar") return Math.floor(gramas / BASE_DECIMAL)
  const proximo = gramas * BASE_DECIMAL + Number(tecla)
  return proximo > PESO_MAXIMO_NA_BALANCA_GRAMAS ? gramas : proximo
}

const visor = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: CASAS_DO_VISOR,
  maximumFractionDigits: CASAS_DO_VISOR,
})

export function pesoEmQuilos(gramas: number): string {
  return `${visor.format(gramas / GRAMAS_POR_QUILO)} kg`
}
