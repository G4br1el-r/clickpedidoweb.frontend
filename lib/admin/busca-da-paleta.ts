import type { Pedido, Produto } from "./dados/tipos"
import { normalizar } from "./secoes"

export type ResultadoDaPaleta = { id: string; titulo: string; href: string; filialId?: string }
export type PedidoDaPaleta = ResultadoDaPaleta & { numero: number }

const TAMANHO_MINIMO_DO_TERMO = 2
const MAXIMO_POR_GRUPO = 5
const DIGITOS_MINIMOS_DO_TELEFONE = 4
const NUMERO = /^#?(\d+)$/

type ComFilialOpcional = { filialId?: string }

function endereco(caminho: string, chave: string, id: string, { filialId }: ComFilialOpcional) {
  const parametros = new URLSearchParams({ [chave]: id })
  if (filialId) parametros.set("filial", filialId)
  return `${caminho}?${parametros}`
}

function pontoDoPedido(pedido: Pedido, termo: string, numero: string | undefined) {
  if (numero) {
    const texto = String(pedido.numero)
    if (texto === numero) return 2
    if (texto.includes(numero)) return 1
    if (numero.length >= DIGITOS_MINIMOS_DO_TELEFONE && pedido.cliente.telefone.endsWith(numero)) {
      return 1
    }
    return 0
  }
  return normalizar(pedido.cliente.nome).includes(termo) ? 1 : 0
}

export function buscarNaPaleta(
  busca: string,
  {
    pedidos,
    produtos,
  }: {
    pedidos: readonly Pedido[]
    produtos: readonly (Produto & ComFilialOpcional)[]
  },
): { pedidos: PedidoDaPaleta[]; produtos: ResultadoDaPaleta[] } {
  const termo = normalizar(busca.trim())
  if (termo.length < TAMANHO_MINIMO_DO_TERMO) return { pedidos: [], produtos: [] }
  const numero = NUMERO.exec(termo)?.[1]

  const achados = pedidos
    .map((pedido) => ({ pedido, ponto: pontoDoPedido(pedido, termo, numero) }))
    .filter(({ ponto }) => ponto > 0)
    .toSorted((a, b) => b.ponto - a.ponto)
    .slice(0, MAXIMO_POR_GRUPO)
    .map(({ pedido }) => ({
      id: String(pedido.id),
      numero: pedido.numero,
      titulo: `Pedido #${pedido.numero} · ${pedido.cliente.nome}`,
      href: endereco("/admin/pedidos", "pedido", String(pedido.id), pedido),
      ...(pedido.filialId ? { filialId: pedido.filialId } : {}),
    }))

  const produtosAchados = numero
    ? []
    : produtos
        .filter((produto) => normalizar(produto.nome).includes(termo))
        .slice(0, MAXIMO_POR_GRUPO)
        .map((produto) => ({
          id: produto.id,
          titulo: produto.nome,
          href: endereco("/admin/cardapio", "produto", produto.id, produto),
          ...(produto.filialId ? { filialId: produto.filialId } : {}),
        }))

  return { pedidos: achados, produtos: produtosAchados }
}
