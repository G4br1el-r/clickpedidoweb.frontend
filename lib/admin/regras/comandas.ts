import type { ItemPedido, Pedido, StatusPedido } from "../dados/tipos"

const CENTAVOS = 100
const PRIMEIRA_COMANDA = 1

const ORDEM_DA_COZINHA: StatusPedido[] = ["recebido", "em-preparo", "pronto"]

const reais = (valor: number) => Math.round(valor * CENTAVOS) / CENTAVOS

/** Os números das mesas do grupo, em ordem: "4+5+6". */
export const rotuloDoGrupo = (numeros: number[]) => numeros.toSorted((a, b) => a - b).join("+")

/** Como a cozinha, o cupom e a fila chamam a mesa: "Mesa 4+5+6 · Casal A". */
export function rotuloDaMesa({ mesa }: Pick<Pedido, "mesa">): string {
  if (!mesa) return ""
  const base = `Mesa ${mesa.grupo ?? mesa.numero}`
  return mesa.nomeComanda ? `${base} · ${mesa.nomeComanda}` : base
}

/** "Comanda 1", "Comanda 2"... a primeira que ainda não está em uso. */
export function proximoNomeDeComanda(abertas: { nome: string }[]): string {
  const usados = new Set(abertas.map(({ nome }) => nome))
  let numero = abertas.length + PRIMEIRA_COMANDA
  while (usados.has(`Comanda ${numero}`)) numero += 1
  return `Comanda ${numero}`
}

/** Ao juntar comandas, vale o status mais atrasado: a cozinha ainda tem o que fazer. */
export function statusDaJuncao(status: StatusPedido[]): StatusPedido {
  const posicoes = status.map((atual) => ORDEM_DA_COZINHA.indexOf(atual))
  return ORDEM_DA_COZINHA[Math.min(...posicoes)] ?? "pronto"
}

function renumerar(itens: ItemPedido[], comandaId: number): ItemPedido[] {
  const porRodada = new Map<number, number>()
  return itens.map((item) => {
    const rodada = item.rodada ?? PRIMEIRA_COMANDA
    const posicao = (porRodada.get(rodada) ?? 0) + 1
    porRodada.set(rodada, posicao)
    return { ...item, id: `${comandaId}-${rodada}-${posicao}` }
  })
}

/** Os itens de várias comandas numa só, na ordem em que foram lançados, com id da comanda que fica. */
export function juntarItens(comandas: Pedido[], comandaId: number): ItemPedido[] {
  const todos = comandas
    .flatMap((comanda) => comanda.itens)
    .map((item, posicao) => ({ item, posicao }))
    .sort(
      (a, b) =>
        (a.item.lancadoEm ?? "").localeCompare(b.item.lancadoEm ?? "") || a.posicao - b.posicao,
    )
    .map(({ item }) => item)
  return renumerar(todos, comandaId)
}

export type ItemEscolhido = { itemId: string; quantidade: number }

/**
 * Parte os itens em dois: o que fica e o que vai para a nova comanda. O item pode ir inteiro
 * ou só em parte; os totais acompanham a quantidade que ficou em cada lado.
 */
export function separarItens(
  itens: ItemPedido[],
  escolhidos: ItemEscolhido[],
  novaComandaId: number,
): { ficam: ItemPedido[]; vao: ItemPedido[] } {
  if (escolhidos.length === 0) throw new Error("Escolha o que vai para a nova comanda.")
  const levado = new Map<string, number>()
  for (const { itemId, quantidade } of escolhidos) {
    const item = itens.find((atual) => atual.id === itemId)
    if (!item) throw new Error("Item não encontrado na comanda")
    const total = (levado.get(itemId) ?? 0) + quantidade
    if (!Number.isInteger(quantidade) || quantidade < 1 || total > item.quantidade) {
      throw new Error("Quantidade maior do que a comanda tem.")
    }
    levado.set(itemId, total)
  }
  const ficam: ItemPedido[] = []
  const vao: ItemPedido[] = []
  for (const item of itens) {
    const quantidade = levado.get(item.id) ?? 0
    if (quantidade === 0) {
      ficam.push(item)
      continue
    }
    const parte = (quantas: number) => ({
      ...item,
      quantidade: quantas,
      total: reais((item.total * quantas) / item.quantidade),
    })
    if (quantidade < item.quantidade) ficam.push(parte(item.quantidade - quantidade))
    vao.push(parte(quantidade))
  }
  if (ficam.length === 0) throw new Error("Deixe pelo menos um item na comanda de origem.")
  return { ficam, vao: renumerar(vao, novaComandaId) }
}
